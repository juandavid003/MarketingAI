import { randomUUID } from "crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { CreditsError, chargeUsage, creditBalance, holdUsage, refundUsage, settleUsage, type AiAccess } from "@/lib/credits";
import { approvePayment, revertPayment } from "@/lib/billing";

// Credits against the real database: the row lock is what keeps scenes
// generated at the same time from spending the same credits. Same rules as
// isolation.test.ts: fake "__test__" rows, deleted in afterAll. No email.
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));

const run = randomUUID().slice(0, 8);
const userId = `__test__credits-${run}`;
let businessId = "";
let access: AiAccess;
const clip = (costUsd: number) => ({ feature: "video" as const, model: "test/model", units: 1, costUsd });

async function pay(kind: string, creditsUsd: number) {
  const p = await prisma.payment.create({
    data: { businessId, userId, userEmail: `${userId}@example.invalid`, method: "manual", kind, amountCents: 1, creditsUsd },
  });
  expect(await approvePayment(p.id, null)).toBe(true);
  expect(await approvePayment(p.id, null)).toBe(false);
  return p;
}

beforeAll(async () => {
  await prisma.user.create({ data: { id: userId, name: "__test__ credits", email: `${userId}@example.invalid` } });
  businessId = (
    await prisma.business.create({
      data: {
        userId,
        name: `__test__ credits ${run}`,
        industry: "test",
        description: "test",
        targetAudience: "test",
        location: "Quito, Ecuador",
        objective: "test",
      },
    })
  ).id;
  access = { businessId, provider: "higgsfield", mode: "credits", apiKey: "unused" };
});

afterAll(async () => {
  await prisma.auditEvent.deleteMany({ where: { businessId } });
  await prisma.user.deleteMany({ where: { id: userId } });
  await prisma.$disconnect();
});

describe("credits (real database)", () => {
  it("nothing to spend before paying", async () => {
    await expect(holdUsage(access, clip(1))).rejects.toBeInstanceOf(CreditsError);
  });

  it("the plan and a pack fill each pocket, once per payment", async () => {
    await pay("subscription", 10);
    const pack = await pay("credits", 5);
    expect(await creditBalance(businessId)).toMatchObject({ planLeftUsd: 10, extraUsd: 5, leftUsd: 15 });
    await revertPayment(pack);
    expect((await creditBalance(businessId)).extraUsd).toBe(0);
    await pay("credits", 5);
  });

  it("parallel generations never spend more than there is; failures give it back", async () => {
    const results = await Promise.allSettled(Array.from({ length: 6 }, () => holdUsage(access, clip(4))));
    const held = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    expect(held).toHaveLength(3); // 3 × 4 = 12 of 15
    expect((await creditBalance(businessId)).leftUsd).toBeCloseTo(3);

    await Promise.all([refundUsage(held[0]), refundUsage(held[0])]); // twice: once counts
    await settleUsage(held[1]);
    await refundUsage(held[1]); // settled: stays charged
    await refundUsage(held[2]);
    const b = await creditBalance(businessId);
    expect(b.leftUsd).toBeCloseTo(11);
    expect(await prisma.aiUsageEvent.count({ where: { businessId } })).toBe(1);
  });

  it("a cost known afterwards is charged in full", async () => {
    await chargeUsage(access, { feature: "script", model: "test", costUsd: 0.25 });
    expect((await creditBalance(businessId)).leftUsd).toBeCloseTo(10.75);
  });
});
