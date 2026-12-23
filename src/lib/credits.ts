import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { capBlockedReason, type UsageFeature, type UsageProvider } from "@/lib/aiUsage";
import { monthStart } from "@/lib/usage";
import {
  DEFAULT_PLAN_CREDITS_USD,
  DEFAULT_PLAN_PRICE_CENTS,
  creditsLeft,
  formatCredits,
  fundingMode,
  planCreditsLeft,
  rollCycle,
  splitCharge,
  type CreditState,
  type FundingMode,
} from "@/lib/plan";

// The one place that says which key an AI call uses and who pays for it, and
// that moves credits. Rules and arithmetic: lib/plan.ts.
//
//   const access = await aiAccess(businessId, "higgsfield");
//   const id = await holdUsage(access, {...});   // takes the credits first
//   try { …generate… ; await settleUsage(id) } catch { await refundUsage(id) }
//
// Claude's cost is only known afterwards: aiAccess() asks for the typical
// cost of the task to be there, and chargeUsage() takes the real one.

// Shown as-is to the client.
export class CreditsError extends Error {}

const CREDIT_FIELDS = {
  paidUntil: true,
  planCreditsUsd: true,
  extraCreditsUsd: true,
  creditsPeriodEnd: true,
} as const;

// ---------------------------------------------------------------------------
// Settings the admin keeps in /admin
// ---------------------------------------------------------------------------

export type PlanSettings = { priceCents: number; creditsUsd: number };

export async function getPlanSettings(db: Prisma.TransactionClient = prisma): Promise<PlanSettings> {
  const rows = await db.appSetting.findMany({ where: { key: { in: ["plan_price_cents", "plan_credits_usd"] } } });
  const num = (k: string) => Number(rows.find((r) => r.key === k)?.value);
  const price = num("plan_price_cents");
  const credits = num("plan_credits_usd");
  return {
    priceCents: Number.isInteger(price) && price > 0 ? price : DEFAULT_PLAN_PRICE_CENTS,
    creditsUsd: Number.isFinite(credits) && credits > 0 ? credits : DEFAULT_PLAN_CREDITS_USD,
  };
}

const KEY_SETTING: Record<UsageProvider, string> = {
  claude: "platform_claude_key",
  higgsfield: "platform_higgsfield_key",
};

export async function savePlatformKey(provider: UsageProvider, apiKey: string): Promise<void> {
  const value = encryptSecret(apiKey);
  const key = KEY_SETTING[provider];
  await prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
}

async function platformKey(provider: UsageProvider): Promise<string | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY_SETTING[provider] } });
  return row ? decryptSecret(row.value) : null;
}

// Last characters of each platform key, or null when missing.
export async function platformKeys(): Promise<Record<UsageProvider, string | null>> {
  const [claude, higgsfield] = await Promise.all([platformKey("claude"), platformKey("higgsfield")]);
  return { claude: claude?.slice(-4) ?? null, higgsfield: higgsfield?.slice(-4) ?? null };
}

// The plan can only be sold while the platform can serve its AI.
export async function platformAiReady(): Promise<boolean> {
  const n = await prisma.appSetting.count({ where: { key: { in: Object.values(KEY_SETTING) } } });
  return n === Object.keys(KEY_SETTING).length;
}

// ---------------------------------------------------------------------------
// Balance
// ---------------------------------------------------------------------------

export type CreditBalance = {
  metered: boolean; // false = the platform owner's business: nothing to count
  leftUsd: number;
  planLeftUsd: number;
  planTotalUsd: number;
  extraUsd: number;
  renewsAt: Date | null; // when the plan's credits start again
};

export async function creditBalance(businessId: string, now: Date = new Date()): Promise<CreditBalance> {
  const [b, plan] = await Promise.all([
    prisma.business.findUniqueOrThrow({
      where: { id: businessId },
      select: { ...CREDIT_FIELDS, user: { select: { role: true } } },
    }),
    getPlanSettings(),
  ]);
  // Previewed, not saved: the row rolls over on the next charge.
  const s = rollCycle(b, plan.creditsUsd, now);
  const running = s.creditsPeriodEnd != null && s.creditsPeriodEnd > now && s.paidUntil != null && s.paidUntil > now;
  return {
    metered: b.user.role !== "admin",
    leftUsd: Math.max(0, creditsLeft(s, now)),
    planLeftUsd: planCreditsLeft(s, now),
    planTotalUsd: running ? Math.max(plan.creditsUsd, s.planCreditsUsd) : 0,
    extraUsd: s.extraCreditsUsd,
    renewsAt: running ? s.creditsPeriodEnd : null,
  };
}

export function notEnoughCredits(neededUsd: number, leftUsd: number): string {
  return `Te quedan ${formatCredits(Math.max(0, leftUsd))} créditos y esto necesita unos ${formatCredits(neededUsd)}. Recarga en Negocio → Plan y créditos.`;
}

// ---------------------------------------------------------------------------
// Using the AI
// ---------------------------------------------------------------------------

export type AiAccess = { businessId: string; provider: UsageProvider; mode: FundingMode; apiKey: string };

export type UsageEvent = {
  feature: UsageFeature;
  model: string;
  inputTokens?: number;
  outputTokens?: number;
  cacheReadTokens?: number;
  cacheWriteTokens?: number;
  units?: number;
  costUsd: number;
};

// The key for this call, once there's enough to pay `needsUsd`. Throws
// CreditsError with what to do otherwise.
export async function aiAccess(businessId: string, provider: UsageProvider, needsUsd = 0): Promise<AiAccess> {
  const b = await prisma.business.findUniqueOrThrow({
    where: { id: businessId },
    select: {
      aiApiKeyEncrypted: true,
      higgsfieldApiKeyEncrypted: true,
      user: { select: { role: true } },
    },
  });
  const own = provider === "claude" ? b.aiApiKeyEncrypted : b.higgsfieldApiKeyEncrypted;
  const mode = fundingMode(b.user.role, own != null);
  if (mode === "own") {
    const blocked = await ownCapBlocked(businessId, provider, 0);
    if (blocked) throw new CreditsError(blocked);
    return { businessId, provider, mode, apiKey: decryptSecret(own!) };
  }
  if (mode === "credits") {
    const { leftUsd } = await creditBalance(businessId);
    if (leftUsd <= 0 || leftUsd < needsUsd) throw new CreditsError(notEnoughCredits(needsUsd, leftUsd));
  }
  const apiKey = await platformKey(provider);
  if (!apiKey) {
    console.error(`[credits] platform ${provider} key missing: set it in /admin`);
    throw new CreditsError("La IA no está disponible en este momento. Ya lo estamos revisando; intenta más tarde.");
  }
  return { businessId, provider, mode, apiKey };
}

// The monthly caps still protect the owner's own keys.
async function ownCapBlocked(businessId: string, provider: UsageProvider, nextUsd: number): Promise<string | null> {
  const b = await prisma.business.findUnique({
    where: { id: businessId },
    select: { claudeMonthlyCapUsd: true, higgsfieldMonthlyCapUsd: true },
  });
  const cap = provider === "claude" ? b?.claudeMonthlyCapUsd : b?.higgsfieldMonthlyCapUsd;
  if (!cap) return null;
  const spent = await prisma.aiUsageEvent.aggregate({
    where: { businessId, provider, createdAt: { gte: monthStart() } },
    _sum: { costUsd: true },
  });
  return capBlockedReason(provider, spent._sum.costUsd ?? 0, cap, nextUsd);
}

// Locks the business's row for the rest of the transaction, so two scenes
// generated at once can't spend the same credits, and brings its cycle up to
// date. Every change to the credits goes through here.
export async function lockCredits(
  tx: Prisma.TransactionClient,
  businessId: string,
  now: Date
): Promise<{ state: CreditState; allowanceUsd: number }> {
  await tx.$queryRaw`SELECT 1 FROM "Business" WHERE id = ${businessId} FOR UPDATE`;
  const b = await tx.business.findUniqueOrThrow({ where: { id: businessId }, select: CREDIT_FIELDS });
  const { creditsUsd } = await getPlanSettings(tx);
  return { state: rollCycle(b, creditsUsd, now), allowanceUsd: creditsUsd };
}

async function record(access: AiAccess, event: UsageEvent, hold: boolean): Promise<string> {
  const { businessId, provider, mode } = access;
  const data = { ...event, businessId, provider, fundedBy: mode, settled: !hold };
  if (mode !== "credits") {
    if (hold && mode === "own") {
      const blocked = await ownCapBlocked(businessId, provider, event.costUsd);
      if (blocked) throw new CreditsError(blocked);
    }
    return (await prisma.aiUsageEvent.create({ data, select: { id: true } })).id;
  }
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const { state } = await lockCredits(tx, businessId, now);
    const left = creditsLeft(state, now);
    if (hold && left < event.costUsd) throw new CreditsError(notEnoughCredits(event.costUsd, left));
    const part = splitCharge(state, event.costUsd, now);
    await tx.business.update({
      where: { id: businessId },
      data: {
        creditsPeriodEnd: state.creditsPeriodEnd,
        planCreditsUsd: state.planCreditsUsd - part.plan,
        extraCreditsUsd: state.extraCreditsUsd - part.extra,
      },
    });
    return (await tx.aiUsageEvent.create({ data: { ...data, extraUsd: part.extra }, select: { id: true } })).id;
  });
}

// After a call whose cost is already known and spent. Never breaks the work
// it measures: a failure here is logged.
export async function chargeUsage(access: AiAccess, event: UsageEvent): Promise<void> {
  await record(access, event, false).catch((err) => console.error("[chargeUsage]", err));
}

// Before a generation with a known price: takes the credits or throws.
export function holdUsage(access: AiAccess, event: UsageEvent): Promise<string> {
  return record(access, event, true);
}

export async function settleUsage(eventId: string): Promise<void> {
  await prisma.aiUsageEvent
    .updateMany({ where: { id: eventId }, data: { settled: true } })
    .catch((err) => console.error("[settleUsage]", err));
}

// The generation failed (the provider doesn't charge those): the credits go
// back where they came from and the event disappears. Once only.
export async function refundUsage(eventId: string): Promise<void> {
  const now = new Date();
  await prisma
    .$transaction(async (tx) => {
      const event = await tx.aiUsageEvent.findUnique({ where: { id: eventId } });
      if (!event || event.settled) return;
      // Lock first, then delete: the count says whether it's still ours.
      const { state } = await lockCredits(tx, event.businessId, now);
      const { count } = await tx.aiUsageEvent.deleteMany({ where: { id: eventId, settled: false } });
      if (count === 0 || event.fundedBy !== "credits") return;
      await tx.business.update({
        where: { id: event.businessId },
        data: {
          creditsPeriodEnd: state.creditsPeriodEnd,
          planCreditsUsd: state.planCreditsUsd + (event.costUsd - event.extraUsd),
          extraCreditsUsd: state.extraCreditsUsd + event.extraUsd,
        },
      });
    })
    .catch((err) => console.error("[refundUsage]", eventId, err));
}

// Holds left behind by a restart in the middle of a generation (they last 15
// minutes at most). Runs hourly from publishScheduler.
export async function refundStaleHolds(now: Date = new Date()): Promise<number> {
  const stale = await prisma.aiUsageEvent.findMany({
    where: { settled: false, createdAt: { lt: new Date(now.getTime() - 60 * 60_000) } },
    select: { id: true },
  });
  for (const { id } of stale) await refundUsage(id);
  return stale.length;
}

// Can this business use the AI at all right now? For showing the buttons.
export async function aiAvailable(businessId: string): Promise<boolean> {
  const { metered, leftUsd } = await creditBalance(businessId);
  return !metered || leftUsd > 0;
}
