import "server-only";
import { prisma } from "@/lib/prisma";
import { fillDays } from "@/lib/dayCounts";

// Clicks on a business's tracked links, one figure per day (UTC), oldest first.
export async function clicksPerDay(businessId: string, days: number): Promise<{ label: string; value: number }[]> {
  const now = new Date();
  const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - days + 1));
  const rows = await prisma.$queryRaw<{ day: string; n: number }[]>`
    SELECT to_char(c."createdAt", 'YYYY-MM-DD') AS day, count(*)::int AS n
    FROM "LinkClick" c JOIN "TrackedLink" l ON l.id = c."linkId"
    WHERE l."businessId" = ${businessId} AND c."createdAt" >= ${since}
    GROUP BY 1`;
  return fillDays(new Map(rows.map((r) => [r.day, r.n])), days, now);
}
