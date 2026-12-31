// The plan, the credit packs and the credit arithmetic. Pure (no I/O),
// unit-tested; lib/credits.ts applies it to the database and lib/billing.ts
// to payments.
//
// Since 2026-12-23 there is one plan, US$149 a month, and the platform pays
// the AI (Claude + Higgsfield). The plan includes an amount of it every
// month, shown to the client as credits; anything beyond is bought as extra
// credits. 1 credit = US$0.01 of real AI cost, so every sale leaves us:
//   price − PayPhone's commission − all its credits spent.
// The plan must leave at least US$99 (tests/plan.test.ts).

export const CREDIT_USD = 0.01;

// PayPhone: 5% + 15% IVA on that commission (payphone.app/business, 2026-12).
export const PAYPHONE_FEE = 0.05 * 1.15;

export const PLAN_NAME = "AI Content Growth";
export const DEFAULT_PLAN_PRICE_CENTS = 14_900;
export const DEFAULT_PLAN_CREDITS_USD = 40;

// Extra credits: the bigger the pack, the cheaper each one. They don't expire.
export type CreditPack = { id: string; priceCents: number; creditsUsd: number };
export const CREDIT_PACKS: CreditPack[] = [
  { id: "p25", priceCents: 2_500, creditsUsd: 17.5 },
  { id: "p50", priceCents: 5_000, creditsUsd: 37.5 },
  { id: "p100", priceCents: 10_000, creditsUsd: 80 },
];

export function findPack(id: string | null | undefined): CreditPack | null {
  return CREDIT_PACKS.find((p) => p.id === id) ?? null;
}

// How the plan's price is told: what its credits would cost as recharges, at
// the best price we sell them, and the rest is the system (US$149 = 99 + 50).
// Only a way to say it: the plan is one payment and nothing changes in it.
export function planParts(plan: { priceCents: number; creditsUsd: number }): { systemUsd: number; creditsWorthUsd: number } {
  const perDollar = Math.max(...CREDIT_PACKS.map((p) => p.creditsUsd / (p.priceCents / 100)));
  const price = plan.priceCents / 100;
  const creditsWorthUsd = Math.min(Math.floor(plan.creditsUsd / perDollar + 1e-6), price);
  return { systemUsd: Math.round((price - creditsWorthUsd) * 100) / 100, creditsWorthUsd };
}

// What a sale leaves after the commission and with every credit spent.
export function netUsd(priceCents: number, creditsUsd: number): number {
  return (priceCents / 100) * (1 - PAYPHONE_FEE) - creditsUsd;
}

// ---------------------------------------------------------------------------
// Credits on screen
// ---------------------------------------------------------------------------

export function toCredits(usd: number): number {
  // Rounding first hides float noise (4.35 / 0.01 = 434.99…).
  return Math.round(Math.round((usd / CREDIT_USD) * 1e6) / 1e6);
}

export function formatCredits(usd: number): string {
  if (usd > 0 && usd < CREDIT_USD) return "menos de 1";
  return String(toCredits(usd)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

// A 30 s reel in automatic mode is ≈ US$4.55: five scenes on Higgsfield
// ($4.23) plus its script, texts and scene prompts by Claude ($0.32). US$5
// leaves room to redo a scene now and then.
export const REEL_USD = 5;
// Campaigns, ideas, assistant and reports of a month (Claude).
export const PLANNING_USD = 2;

export function reelsFor(creditsUsd: number): number {
  return Math.max(0, Math.floor(creditsUsd / REEL_USD));
}

// Reels in the plan, once the month's planning is set apart.
export function planReels(creditsUsd: number): number {
  return reelsFor(creditsUsd - PLANNING_USD);
}

// ---------------------------------------------------------------------------
// Monthly cycle
// ---------------------------------------------------------------------------

const DAY = 86_400_000;

// Same day next month(s), clamped to the month's last day (Jan 31 → Feb 28).
export function addMonths(date: Date, months: number): Date {
  const d = new Date(date.getTime());
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, lastDay));
  return d;
}

// A cycle lasts a month and never outlives what's paid; a tail of a few days
// (months of different length) belongs to the last cycle, not to a new one.
export function cycleEnd(start: Date, paidUntil: Date): Date {
  const end = addMonths(start, 1);
  return paidUntil.getTime() - end.getTime() < 5 * DAY ? paidUntil : end;
}

export type CreditState = {
  paidUntil: Date | null;
  planCreditsUsd: number; // left of this cycle's allowance
  extraCreditsUsd: number; // bought or given: don't expire
  // null = never had a cycle with credits (the old $99 plan). With a payment
  // made ahead it's where the first one starts.
  creditsPeriodEnd: Date | null;
};

const after = (d: Date | null, now: Date): boolean => d != null && d.getTime() > now.getTime();

// The state as of now: when the cycle ended and the subscription goes on,
// the plan's credits start again (what was left of the old ones is lost).
export function rollCycle(s: CreditState, allowanceUsd: number, now: Date): CreditState {
  const paid = s.paidUntil;
  if (!s.creditsPeriodEnd || after(s.creditsPeriodEnd, now) || !paid || !after(paid, now)) return s;
  let end = cycleEnd(s.creditsPeriodEnd, paid);
  while (!after(end, now)) end = cycleEnd(end, paid);
  return { ...s, planCreditsUsd: allowanceUsd, creditsPeriodEnd: end };
}

// This cycle's credits only count while the cycle and the subscription run.
export function planCreditsLeft(s: CreditState, now: Date): number {
  return after(s.creditsPeriodEnd, now) && after(s.paidUntil, now) ? Math.max(0, s.planCreditsUsd) : 0;
}

export function creditsLeft(s: CreditState, now: Date): number {
  return planCreditsLeft(s, now) + s.extraCreditsUsd;
}

// Which pocket pays: the plan's credits first (they expire), then the extra
// ones. `extra` can exceed what's there only for a cost known after the fact
// (Claude); it leaves a small debt the next recharge covers.
export function splitCharge(s: CreditState, usd: number, now: Date): { plan: number; extra: number } {
  const plan = Math.min(usd, planCreditsLeft(s, now));
  return { plan, extra: usd - plan };
}

// The state once a payment is approved. `periodEnd` = the new paidUntil, for
// a subscription. Payments from before the credits carry none: only time.
export function applyPayment(
  state: CreditState,
  payment: { kind: string; creditsUsd: number },
  allowanceUsd: number,
  periodEnd: Date | null,
  now: Date
): CreditState {
  const s = rollCycle(state, allowanceUsd, now);
  if (payment.kind === "credits") return { ...s, extraCreditsUsd: s.extraCreditsUsd + payment.creditsUsd };
  const next = { ...s, paidUntil: periodEnd ?? s.paidUntil };
  if (payment.creditsUsd <= 0 || !periodEnd) return next;
  // Paid ahead: this cycle goes on as it is and the new one starts after it.
  if (after(s.paidUntil, now)) return { ...next, creditsPeriodEnd: s.creditsPeriodEnd ?? s.paidUntil };
  return { ...next, planCreditsUsd: payment.creditsUsd, creditsPeriodEnd: cycleEnd(now, periodEnd) };
}

// ---------------------------------------------------------------------------
// Who pays an AI call
// ---------------------------------------------------------------------------

// credits: the platform's key, charged to the business's credits (clients).
// The platform owner's businesses are never charged: own = the key saved in
// that business, platform = the platform's.
export type FundingMode = "own" | "platform" | "credits";

export function fundingMode(ownerRole: string, hasOwnKey: boolean): FundingMode {
  if (ownerRole !== "admin") return "credits";
  return hasOwnKey ? "own" : "platform";
}
