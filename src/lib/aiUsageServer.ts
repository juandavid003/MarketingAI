import "server-only";
import { prisma } from "@/lib/prisma";
import { monthStart } from "@/lib/usage";
import { capBlockedReason, summarizeUsage, type UsageFeature, type UsageProvider } from "@/lib/aiUsage";

// Recording and reading AI consumption (lib/aiUsage.ts has the rules).

export async function recordUsage(event: {
  businessId: string;
  provider: UsageProvider;
  feature: UsageFeature;
  model: string;
  inputTokens?: number;
  outputTokens?: number;
  cacheReadTokens?: number;
  cacheWriteTokens?: number;
  units?: number;
  costUsd: number;
}): Promise<void> {
  // Metering must never break the work it measures.
  await prisma.aiUsageEvent.create({ data: event }).catch((err) => console.error("[recordUsage]", err));
}

export async function monthSpend(businessId: string, provider: UsageProvider, since: Date = monthStart()): Promise<number> {
  const agg = await prisma.aiUsageEvent.aggregate({
    where: { businessId, provider, createdAt: { gte: since } },
    _sum: { costUsd: true },
  });
  return agg._sum.costUsd ?? 0;
}

export async function claudeCapBlockedReason(businessId: string): Promise<string | null> {
  const b = await prisma.business.findUnique({ where: { id: businessId }, select: { claudeMonthlyCapUsd: true } });
  if (!b?.claudeMonthlyCapUsd) return null;
  return capBlockedReason("claude", await monthSpend(businessId, "claude"), b.claudeMonthlyCapUsd);
}

export async function higgsfieldCapBlockedReason(businessId: string, nextUsd: number): Promise<string | null> {
  const b = await prisma.business.findUnique({ where: { id: businessId }, select: { higgsfieldMonthlyCapUsd: true } });
  if (!b?.higgsfieldMonthlyCapUsd) return null;
  return capBlockedReason("higgsfield", await monthSpend(businessId, "higgsfield"), b.higgsfieldMonthlyCapUsd, nextUsd);
}

export async function usageForMonth(businessId: string, since: Date = monthStart(), until?: Date) {
  const rows = await prisma.aiUsageEvent.findMany({
    where: { businessId, createdAt: { gte: since, ...(until ? { lt: until } : {}) } },
    select: {
      provider: true,
      feature: true,
      inputTokens: true,
      outputTokens: true,
      cacheReadTokens: true,
      cacheWriteTokens: true,
      units: true,
      costUsd: true,
    },
  });
  return summarizeUsage(rows);
}
