import "server-only";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { sendEmail } from "@/lib/email";
import { publicBaseUrl } from "@/lib/links";
import { reminderStageDue } from "@/lib/billingReminders";
import { getPlanSettings, lockCredits, type PlanSettings } from "@/lib/credits";
import { PLAN_NAME, addMonths, applyPayment, findPack, formatCredits } from "@/lib/plan";

// Payments: the plan (US$149 a month per business, AI credits included) and
// packs of extra credits. Each approved plan payment extends
// Business.paidUntil by its months: from today if it had expired, from
// paidUntil if it's renewed early, so paying ahead never loses days. What a
// payment does to the credits: lib/plan.ts. Access rules: lib/access.ts.

export type BillingSettings = PlanSettings & { transferDetails: string };

export async function getBillingSettings(): Promise<BillingSettings> {
  const [plan, transfer] = await Promise.all([
    getPlanSettings(),
    prisma.appSetting.findUnique({ where: { key: "transfer_details" } }),
  ]);
  return { ...plan, transferDetails: transfer?.value ?? "" };
}

export async function saveBillingSettings(settings: BillingSettings): Promise<void> {
  const values = {
    plan_price_cents: String(settings.priceCents),
    plan_credits_usd: String(settings.creditsUsd),
    transfer_details: settings.transferDetails,
  };
  await prisma.$transaction(
    Object.entries(values).map(([key, value]) =>
      prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } })
    )
  );
}

// What the client is paying: "plan" (one month) or "credits:<pack>". The
// amount always comes from here, never from the form.
export type Quote = { kind: "subscription" | "credits"; amountCents: number; creditsUsd: number; label: string };

export function quoteItem(item: string, plan: PlanSettings): Quote | null {
  if (item === "plan") {
    return { kind: "subscription", amountCents: plan.priceCents, creditsUsd: plan.creditsUsd, label: `Plan ${PLAN_NAME} · 1 mes` };
  }
  const pack = item.startsWith("credits:") ? findPack(item.slice("credits:".length)) : null;
  if (!pack) return null;
  return {
    kind: "credits",
    amountCents: pack.priceCents,
    creditsUsd: pack.creditsUsd,
    label: `${formatCredits(pack.creditsUsd)} créditos extra`,
  };
}

export function paymentLabel(p: { kind: string; months: number; creditsUsd: number }): string {
  if (p.kind === "credits") return `${formatCredits(p.creditsUsd)} créditos extra`;
  return `Plan · ${p.months} ${p.months === 1 ? "mes" : "meses"}`;
}

export function formatUsd(cents: number): string {
  return `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

// The period a payment covers, given the business's current paidUntil.
export function periodFor(paidUntil: Date | null, months: number, now: Date = new Date()): { start: Date; end: Date } {
  const start = paidUntil && paidUntil.getTime() > now.getTime() ? paidUntil : now;
  return { start, end: addMonths(start, months) };
}

// Replays a business's approved payments in the order they were approved,
// each one extending from where the previous left off (or from its own
// approval date if there was a gap). Used after deleting a payment, so
// paidUntil and every period are recalculated as if it never existed.
export function replayPeriods(
  payments: { id: string; months: number; approvedAt: Date }[]
): { id: string; start: Date; end: Date }[] {
  let paidUntil: Date | null = null;
  return [...payments]
    .sort((a, b) => a.approvedAt.getTime() - b.approvedAt.getTime())
    .map((p) => {
      const { start, end } = periodFor(paidUntil, p.months, p.approvedAt);
      paidUntil = end;
      return { id: p.id, start, end };
    });
}

export async function recalculateBusinessPeriod(businessId: string): Promise<Date | null> {
  const approved = await prisma.payment.findMany({
    where: { businessId, status: "approved", kind: "subscription" },
    select: { id: true, months: true, reviewedAt: true, createdAt: true },
  });
  const periods = replayPeriods(approved.map((p) => ({ id: p.id, months: p.months, approvedAt: p.reviewedAt ?? p.createdAt })));
  const paidUntil = periods.at(-1)?.end ?? null;
  await prisma.$transaction([
    ...periods.map((p) =>
      prisma.payment.update({ where: { id: p.id }, data: { periodStart: p.start, periodEnd: p.end } })
    ),
    // Reminders: treat the stage already due as sent, so a correction
    // doesn't fire an email by itself.
    prisma.business.update({
      where: { id: businessId },
      data: { paidUntil, reminderStage: paidUntil ? reminderStageDue(paidUntil, 0) : 0 },
    }),
  ]);
  return paidUntil;
}

export type SubscriptionStatus =
  | { kind: "active"; until: Date; daysLeft: number }
  | { kind: "expired"; since: Date }
  | { kind: "never" }
  | { kind: "free" }
  | { kind: "blocked" }
  | { kind: "owner_admin" }
  | { kind: "demo" };

export function subscriptionStatus(
  business: { paidUntil: Date | null; billingOverride: string | null; isDemo: boolean },
  ownerRole: string,
  now: Date = new Date()
): SubscriptionStatus {
  if (business.billingOverride === "blocked") return { kind: "blocked" };
  if (ownerRole === "admin") return { kind: "owner_admin" };
  if (business.isDemo) return { kind: "demo" };
  if (business.billingOverride === "free") return { kind: "free" };
  if (!business.paidUntil) return { kind: "never" };
  if (business.paidUntil.getTime() > now.getTime()) {
    return { kind: "active", until: business.paidUntil, daysLeft: Math.ceil((business.paidUntil.getTime() - now.getTime()) / 86_400_000) };
  }
  return { kind: "expired", since: business.paidUntil };
}

// Approves a pending payment and extends its business, once (concurrent
// callbacks / double clicks can't extend twice). Returns false when the
// payment was no longer pending.
export async function approvePayment(
  paymentId: string,
  reviewer: { id: string; email?: string | null } | null,
  extra: { reference?: string | null; providerTransactionId?: string | null } = {}
): Promise<boolean> {
  const now = new Date();
  const approved = await prisma.$transaction(async (tx) => {
    const claimed = await tx.payment.updateMany({
      where: { id: paymentId, status: "pending" },
      data: { status: "approved", reviewedAt: now, reviewedBy: reviewer?.email ?? "sistema" },
    });
    if (claimed.count === 0) return null;
    const payment = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
    const { state, allowanceUsd } = await lockCredits(tx, payment.businessId, now);
    const period = payment.kind === "subscription" ? periodFor(state.paidUntil, payment.months, now) : null;
    const next = applyPayment(state, payment, allowanceUsd, period?.end ?? null, now);
    await tx.business.update({
      where: { id: payment.businessId },
      data: { ...next, ...(period ? { reminderStage: 0 } : {}) },
    });
    return tx.payment.update({
      where: { id: paymentId },
      data: {
        periodStart: period?.start ?? null,
        periodEnd: period?.end ?? null,
        ...(extra.reference ? { reference: extra.reference } : {}),
        ...(extra.providerTransactionId ? { providerTransactionId: extra.providerTransactionId } : {}),
      },
      include: { business: { select: { name: true, user: { select: { email: true } } } } },
    });
  });
  if (!approved) return false;

  await audit({
    action: "payment.approved",
    actor: reviewer,
    businessId: approved.businessId,
    target: approved.id,
    details: { method: approved.method, kind: approved.kind, amountCents: approved.amountCents, until: approved.periodEnd?.toISOString() },
  });
  const what = paymentLabel(approved);
  const name = `<strong>${escapeHtml(approved.business.name)}</strong>`;
  const result = approved.periodEnd
    ? `Tu suscripción está activa hasta el <strong>${formatDate(approved.periodEnd)}</strong>.`
    : `Ya tienes <strong>${what}</strong> en tu saldo. No vencen.`;
  if (approved.amountCents > 0) {
    await notify(
      approved.business.user.email,
      `${approved.business.name}: pago confirmado`,
      [`Recibimos tu pago de ${formatUsd(approved.amountCents)} por ${name} (${what}).`, result],
      `/business/${approved.businessId}`
    );
  } else {
    await notify(approved.business.user.email, `${approved.business.name}: te regalamos créditos`, [`Sumamos créditos a ${name}.`, result], `/business/${approved.businessId}`);
  }
  if (approved.method === "payphone") {
    await notifyAdmins(`Pago con PayPhone: ${approved.business.name}`, [
      `${escapeHtml(approved.userEmail)} pagó ${formatUsd(approved.amountCents)} con PayPhone por ${name} (${what}).`,
      approved.periodEnd ? `Activo hasta el ${formatDate(approved.periodEnd)}.` : "Los créditos ya están en su saldo.",
      "Constancia en el panel de administración.",
    ]);
  }
  return true;
}

// Emails never block a payment: a missing RESEND_API_KEY or a bounce is
// logged and the flow goes on.
export async function notify(to: string, subject: string, lines: string[], path?: string): Promise<void> {
  try {
    const link = path ? `<p><a href="${publicBaseUrl()}${path}" style="display:inline-block;background:#395C8E;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600">Abrir MarketingAI</a></p>` : "";
    await sendEmail({
      to,
      subject,
      html: `<div style="font-family:Arial,sans-serif;color:#0B1A33;line-height:1.5">${lines.map((l) => `<p>${l}</p>`).join("")}${link}<p style="color:#8293ad;font-size:12px">MarketingAI · Tu departamento de contenido y marketing</p></div>`,
    });
  } catch (err) {
    console.error("[billing] email failed:", err instanceof Error ? err.message : err);
  }
}

export async function notifyAdmins(subject: string, lines: string[]): Promise<void> {
  const admins = await prisma.user.findMany({ where: { role: "admin" }, select: { email: true } });
  for (const a of admins) await notify(a.email, subject, lines, "/admin");
}

export function formatDate(d: Date): string {
  return d.toLocaleDateString("es-EC", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Guayaquil" });
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

// Undoes an approved payment that was a mistake: its extra credits leave the
// balance (never below zero), its months leave paidUntil.
export async function revertPayment(payment: { businessId: string; kind: string; creditsUsd: number }): Promise<Date | null> {
  if (payment.kind !== "credits") return recalculateBusinessPeriod(payment.businessId);
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const { state } = await lockCredits(tx, payment.businessId, now);
    const extraCreditsUsd = Math.min(state.extraCreditsUsd, Math.max(0, state.extraCreditsUsd - payment.creditsUsd));
    await tx.business.update({ where: { id: payment.businessId }, data: { extraCreditsUsd } });
    return state.paidUntil;
  });
}
