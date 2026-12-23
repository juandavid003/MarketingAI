import "server-only";
import { prisma } from "@/lib/prisma";
import { monthStart } from "@/lib/usage";
import { summarizeUsage } from "@/lib/aiUsage";

// Reading AI consumption (lib/aiUsage.ts has the rules). Recording and
// charging it: lib/credits.ts.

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
