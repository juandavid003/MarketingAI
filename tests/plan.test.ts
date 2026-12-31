import { describe, expect, it } from "vitest";
import {
  CREDIT_PACKS,
  DEFAULT_PLAN_CREDITS_USD,
  DEFAULT_PLAN_PRICE_CENTS,
  REEL_USD,
  applyPayment,
  creditsLeft,
  cycleEnd,
  formatCredits,
  fundingMode,
  netUsd,
  planParts,
  planReels,
  reelsFor,
  rollCycle,
  splitCharge,
  toCredits,
  type CreditState,
} from "@/lib/plan";
import { campaignBundleCost, recommendVideoModel, typicalClaudeCost, videoClipCost, fallbackClipCost } from "@/lib/aiCatalog";

const NOW = new Date("2026-12-23T12:00:00Z");
const day = 86_400_000;
const at = (days: number) => new Date(NOW.getTime() + days * day);
const state = (s: Partial<CreditState>): CreditState => ({
  paidUntil: null,
  planCreditsUsd: 0,
  extraCreditsUsd: 0,
  creditsPeriodEnd: null,
  ...s,
});
const SUB = { kind: "subscription", creditsUsd: 40 };

describe("what each sale leaves", () => {
  it("the plan leaves at least US$99 with every credit spent, PayPhone paid", () => {
    expect(netUsd(DEFAULT_PLAN_PRICE_CENTS, DEFAULT_PLAN_CREDITS_USD)).toBeGreaterThanOrEqual(99);
  });
  it("is told as US$99 of system plus US$50 in credits, which no recharge gives for less", () => {
    const plan = { priceCents: DEFAULT_PLAN_PRICE_CENTS, creditsUsd: DEFAULT_PLAN_CREDITS_USD };
    expect(planParts(plan)).toEqual({ systemUsd: 99, creditsWorthUsd: 50 });
    for (const p of CREDIT_PACKS) expect((p.creditsUsd / p.priceCents) * 5_000).toBeLessThanOrEqual(DEFAULT_PLAN_CREDITS_USD);
    expect(planParts({ priceCents: 3_000, creditsUsd: 40 })).toEqual({ systemUsd: 0, creditsWorthUsd: 30 });
  });
  it("no pack is sold at a loss, and bigger packs give more per dollar", () => {
    const perDollar = CREDIT_PACKS.map((p) => p.creditsUsd / p.priceCents);
    for (const p of CREDIT_PACKS) expect(netUsd(p.priceCents, p.creditsUsd)).toBeGreaterThan(0);
    expect([...perDollar].sort((a, b) => a - b)).toEqual(perDollar);
  });
  it("the videos we promise fit in the credits at today's prices", () => {
    const scenes = [
      { kind: "action", hasVoice: true },
      { kind: "still", hasVoice: true },
      { kind: "action", hasVoice: false },
      { kind: "still", hasVoice: false },
      { kind: "mixed", hasVoice: true },
    ] as const;
    const clips = scenes.reduce((sum, s) => sum + videoClipCost(recommendVideoModel(s).model, 6)!, 0);
    const claude = typicalClaudeCost(null, "script") + typicalClaudeCost(null, "copy") + 5 * typicalClaudeCost(null, "scene_prompt");
    expect(clips + claude).toBeLessThan(REEL_USD);
    expect(planReels(DEFAULT_PLAN_CREDITS_USD)).toBe(7);
    expect(7 * (clips + claude) + campaignBundleCost(null)).toBeLessThan(DEFAULT_PLAN_CREDITS_USD);
  });
  it("a clip nobody can price is never free", () => {
    expect(fallbackClipCost("unknown/model", 6)).toBeGreaterThan(1);
  });
});

describe("credits on screen", () => {
  it("1 credit = one cent", () => {
    expect(toCredits(4.35)).toBe(435);
    expect(formatCredits(40)).toBe("4.000");
    expect(formatCredits(1234.56)).toBe("123.456");
    expect(formatCredits(0)).toBe("0");
    expect(formatCredits(0.004)).toBe("menos de 1");
    expect(reelsFor(17.5)).toBe(3);
  });
});

describe("monthly cycle", () => {
  it("restarts the plan's credits while paid, keeping the extra ones", () => {
    const s = state({ paidUntil: at(40), creditsPeriodEnd: at(-1), planCreditsUsd: 3, extraCreditsUsd: 5 });
    const r = rollCycle(s, 40, NOW);
    expect(r.planCreditsUsd).toBe(40);
    expect(r.extraCreditsUsd).toBe(5);
    expect(r.creditsPeriodEnd!.getTime()).toBeGreaterThan(NOW.getTime());
  });
  it("doesn't restart before time, unpaid, or without a plan with credits", () => {
    for (const s of [
      state({ paidUntil: at(40), creditsPeriodEnd: at(1), planCreditsUsd: 3 }),
      state({ paidUntil: at(-1), creditsPeriodEnd: at(-1), planCreditsUsd: 3 }),
      state({ paidUntil: at(20) }),
    ])
      expect(rollCycle(s, 40, NOW)).toEqual(s);
  });
  it("skips missed months instead of adding them up", () => {
    const r = rollCycle(state({ paidUntil: at(200), creditsPeriodEnd: at(-70), planCreditsUsd: 1 }), 40, NOW);
    expect(r.planCreditsUsd).toBe(40);
    expect(r.creditsPeriodEnd!.getTime() - NOW.getTime()).toBeLessThan(32 * day);
  });
  it("a few leftover days don't open a cycle of their own", () => {
    const start = new Date("2026-01-31T00:00:00Z");
    expect(cycleEnd(start, new Date("2026-03-03T00:00:00Z"))).toEqual(new Date("2026-03-03T00:00:00Z"));
    expect(cycleEnd(start, new Date("2026-04-30T00:00:00Z"))).toEqual(new Date("2026-02-28T00:00:00Z"));
  });
});

describe("payments", () => {
  it("the first plan payment gives its credits right away", () => {
    const r = applyPayment(state({}), SUB, 40, at(31), NOW);
    expect(creditsLeft(r, NOW)).toBe(40);
    expect(r.paidUntil).toEqual(at(31));
  });
  it("paying ahead doesn't double the credits: they come when the month starts", () => {
    const s = state({ paidUntil: at(3), creditsPeriodEnd: at(3), planCreditsUsd: 10 });
    const r = applyPayment(s, SUB, 40, at(34), NOW);
    expect(creditsLeft(r, NOW)).toBe(10);
    expect(creditsLeft(rollCycle(r, 40, at(4)), at(4))).toBe(40);
  });
  it("a client of the old plan gets credits when the new month starts", () => {
    const r = applyPayment(state({ paidUntil: at(3) }), SUB, 40, at(34), NOW);
    expect(creditsLeft(r, NOW)).toBe(0);
    expect(creditsLeft(rollCycle(r, 40, at(4)), at(4))).toBe(40);
  });
  it("old payments (no credits) only add time", () => {
    const r = applyPayment(state({}), { kind: "subscription", creditsUsd: 0 }, 40, at(31), NOW);
    expect(r.paidUntil).toEqual(at(31));
    expect(creditsLeft(r, NOW)).toBe(0);
  });
  it("a pack adds to the extra credits only", () => {
    const s = state({ paidUntil: at(10), creditsPeriodEnd: at(10), planCreditsUsd: 2, extraCreditsUsd: 1 });
    expect(applyPayment(s, { kind: "credits", creditsUsd: 17.5 }, 40, null, NOW)).toEqual({ ...s, extraCreditsUsd: 18.5 });
  });
});

describe("spending", () => {
  it("uses the plan's credits first, then the extra ones", () => {
    const s = state({ paidUntil: at(10), creditsPeriodEnd: at(10), planCreditsUsd: 2, extraCreditsUsd: 5 });
    expect(splitCharge(s, 3, NOW)).toEqual({ plan: 2, extra: 1 });
    expect(splitCharge({ ...s, paidUntil: at(-1) }, 3, NOW)).toEqual({ plan: 0, extra: 3 });
  });
  it("clients always pay with credits; the platform owner never does", () => {
    expect(fundingMode("client", true)).toBe("credits");
    expect(fundingMode("client", false)).toBe("credits");
    expect(fundingMode("admin", true)).toBe("own");
    expect(fundingMode("admin", false)).toBe("platform");
  });
});
