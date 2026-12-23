"use server";

import { prisma } from "@/lib/prisma";
import { requireUser, businessAccessForUser, type SessionUser } from "@/lib/dal";
import { monthStart } from "@/lib/usage";
import { featureLabel } from "@/lib/aiUsage";
import { creditBalance } from "@/lib/credits";

// The credits at a glance, for the meter in the header of every business
// page: what's left, when the plan's start again and the last things that
// used them. Managers see it too: they're the ones spending.

export type UsageSnapshot = {
  metered: boolean; // false: the platform owner's business, shows US$ spent
  leftUsd: number;
  planLeftUsd: number;
  planTotalUsd: number;
  extraUsd: number;
  renewsAt: string | null;
  monthUsd: number;
  recent: { label: string; usd: number; at: string }[];
};

export async function usageSnapshot(businessId: string): Promise<UsageSnapshot | null> {
  const user = await requireUser();
  const access = await businessAccessForUser(user as SessionUser, businessId, "work");
  if (!access) return null;

  const [balance, month, recent] = await Promise.all([
    creditBalance(businessId),
    prisma.aiUsageEvent.aggregate({ where: { businessId, createdAt: { gte: monthStart() } }, _sum: { costUsd: true } }),
    prisma.aiUsageEvent.findMany({
      where: { businessId },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: { feature: true, costUsd: true, createdAt: true },
    }),
  ]);
  return {
    metered: balance.metered,
    leftUsd: balance.leftUsd,
    planLeftUsd: balance.planLeftUsd,
    planTotalUsd: balance.planTotalUsd,
    extraUsd: balance.extraUsd,
    renewsAt: balance.renewsAt?.toISOString() ?? null,
    monthUsd: month._sum.costUsd ?? 0,
    recent: recent.map((e) => ({ label: featureLabel(e.feature), usd: e.costUsd, at: e.createdAt.toISOString() })),
  };
}
