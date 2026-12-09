import "server-only";
import { prisma } from "@/lib/prisma";
import { conversionRate, type CampaignFunnel } from "@/lib/campaignFunnel";

// Growth memory: what each campaign of a business brought, from its own
// data (content made, publications, link clicks, leads, sales). It feeds the
// campaign list and every new campaign prompt, so the system learns what
// works for this business instead of starting from zero each time.

export async function campaignFunnels(businessId: string): Promise<Map<string, CampaignFunnel>> {
  const [campaigns, publishedItems, links, leads] = await Promise.all([
    prisma.campaign.findMany({
      where: { businessId },
      select: { id: true, _count: { select: { contentPieces: true, planItems: true, publishedPosts: true } } },
    }),
    prisma.contentPlanItem.groupBy({
      by: ["campaignId"],
      where: { businessId, campaignId: { not: null }, status: "published" },
      _count: { _all: true },
    }),
    prisma.trackedLink.findMany({
      where: { businessId, campaignId: { not: null } },
      select: { campaignId: true, _count: { select: { clicks: true } } },
    }),
    prisma.lead.groupBy({
      by: ["campaignId", "status"],
      where: { businessId, campaignId: { not: null } },
      _count: { _all: true },
      _sum: { value: true },
    }),
  ]);

  const out = new Map<string, CampaignFunnel>();
  for (const c of campaigns) {
    out.set(c.id, {
      pieces: c._count.contentPieces,
      planned: c._count.planItems,
      published: c._count.publishedPosts,
      links: 0,
      clicks: 0,
      leads: 0,
      won: 0,
      value: 0,
    });
  }
  for (const p of publishedItems) {
    const f = p.campaignId ? out.get(p.campaignId) : undefined;
    if (f) f.published += p._count._all;
  }
  for (const l of links) {
    const f = l.campaignId ? out.get(l.campaignId) : undefined;
    if (!f) continue;
    f.links += 1;
    f.clicks += l._count.clicks;
  }
  for (const l of leads) {
    const f = l.campaignId ? out.get(l.campaignId) : undefined;
    if (!f) continue;
    f.leads += l._count._all;
    if (l.status === "won") {
      f.won += l._count._all;
      f.value += l._sum.value ?? 0;
    }
  }
  return out;
}

// Short, factual lines for the campaign prompt: the campaigns that brought
// the most, and the ones that were published and brought nothing.
export async function campaignLearnings(businessId: string, limit = 6): Promise<string[]> {
  const [campaigns, funnels] = await Promise.all([
    prisma.campaign.findMany({
      where: { businessId },
      orderBy: { createdAt: "desc" },
      take: 40,
      select: { id: true, title: true, content: true, createdAt: true },
    }),
    campaignFunnels(businessId),
  ]);

  const rows = campaigns
    .map((c) => ({ c, f: funnels.get(c.id)! }))
    .filter(({ f }) => f && (f.published > 0 || f.clicks > 0 || f.leads > 0));
  rows.sort((a, b) => b.f.won - a.f.won || b.f.leads - a.f.leads || b.f.clicks - a.f.clicks);

  return rows.slice(0, limit).map(({ c, f }) => {
    let concept = "";
    try {
      const parsed = JSON.parse(c.content) as { concepto?: string; oferta?: string; captacion?: { canal?: string } };
      concept = [parsed.concepto, parsed.oferta && `oferta: ${parsed.oferta}`, parsed.captacion?.canal && `canal: ${parsed.captacion.canal}`]
        .filter(Boolean)
        .join("; ");
    } catch {
      // older or malformed content: title only
    }
    const rate = conversionRate(f.clicks, f.leads);
    const result =
      f.leads === 0
        ? f.clicks > 0
          ? `${f.clicks} clics y ninguna consulta`
          : "publicada sin clics ni consultas registradas"
        : `${f.clicks} clics, ${f.leads} consultas${rate != null ? ` (${rate}% de los clics)` : ""}, ${f.won} ventas${f.value > 0 ? ` por ${f.value}` : ""}`;
    return `"${c.title}" (${c.createdAt.toISOString().slice(0, 10)})${concept ? ` — ${concept}` : ""}: ${result}.`;
  });
}
