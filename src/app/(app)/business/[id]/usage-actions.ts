"use server";

import { prisma } from "@/lib/prisma";
import { requireUser, businessAccessForUser, type SessionUser } from "@/lib/dal";
import { monthStart } from "@/lib/usage";
import { featureLabel, projectMonth, resolveClaudeModel } from "@/lib/aiUsage";
import { claudeShortName, isClaudeAuto, isVideoAuto, videoModelName } from "@/lib/aiCatalog";
import { videoModelChoice } from "@/lib/videoGen";

// The AI spend at a glance, for the meter in the header of every business
// page: this month per account, against the caps, and the last things that
// cost money. Owner only (managers don't see the owner's bills).

export type UsageSnapshot = {
  monthLabel: string;
  claude: { usd: number; cap: number | null; connected: boolean; model: string };
  higgsfield: { usd: number; cap: number | null; connected: boolean; model: string };
  totalUsd: number;
  projectedUsd: number;
  todayUsd: number;
  recent: { label: string; provider: "claude" | "higgsfield"; model: string; usd: number; at: string }[];
};

export async function usageSnapshot(businessId: string): Promise<UsageSnapshot | null> {
  const user = await requireUser();
  const access = await businessAccessForUser(user as SessionUser, businessId, "manage_settings");
  if (!access) return null;

  const since = monthStart();
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const [business, sums, todaySum, recent] = await Promise.all([
    prisma.business.findUnique({
      where: { id: businessId },
      select: {
        aiApiKeyEncrypted: true,
        aiModel: true,
        higgsfieldApiKeyEncrypted: true,
        videoAiModels: true,
        claudeMonthlyCapUsd: true,
        higgsfieldMonthlyCapUsd: true,
      },
    }),
    prisma.aiUsageEvent.groupBy({
      by: ["provider"],
      where: { businessId, createdAt: { gte: since } },
      _sum: { costUsd: true },
    }),
    prisma.aiUsageEvent.aggregate({ where: { businessId, createdAt: { gte: today } }, _sum: { costUsd: true } }),
    prisma.aiUsageEvent.findMany({
      where: { businessId },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: { feature: true, provider: true, model: true, costUsd: true, createdAt: true },
    }),
  ]);
  if (!business) return null;

  const spent = (p: string) => sums.find((s) => s.provider === p)?._sum.costUsd ?? 0;
  const claudeUsd = spent("claude");
  const higgsfieldUsd = spent("higgsfield");
  const video = videoModelChoice(business.videoAiModels);
  return {
    monthLabel: new Date().toLocaleDateString("es", { month: "long" }),
    claude: {
      usd: claudeUsd,
      cap: business.claudeMonthlyCapUsd,
      connected: business.aiApiKeyEncrypted != null,
      model: isClaudeAuto(business.aiModel) ? "Automático" : claudeShortName(resolveClaudeModel(business.aiModel)),
    },
    higgsfield: {
      usd: higgsfieldUsd,
      cap: business.higgsfieldMonthlyCapUsd,
      connected: business.higgsfieldApiKeyEncrypted != null,
      model: isVideoAuto(video) ? "Automático" : videoModelName(video),
    },
    totalUsd: claudeUsd + higgsfieldUsd,
    projectedUsd: projectMonth(claudeUsd + higgsfieldUsd),
    todayUsd: todaySum._sum.costUsd ?? 0,
    recent: recent.map((e) => ({
      label: featureLabel(e.feature),
      provider: e.provider === "higgsfield" ? "higgsfield" : "claude",
      model: e.provider === "higgsfield" ? videoModelName(e.model) : claudeShortName(e.model),
      usd: e.costUsd,
      at: e.createdAt.toISOString(),
    })),
  };
}
