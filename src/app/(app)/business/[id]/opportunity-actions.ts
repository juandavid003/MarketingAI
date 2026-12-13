"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/dal";
import { businessClaude } from "@/lib/claude";
import { resolveClaudeModel } from "@/lib/aiUsage";
import { toAiBusiness } from "@/lib/businessContext";
import { detectCountry } from "@/lib/adLibrary";
import { upcomingSeasonal } from "@/lib/seasonal";
import { campaignLearnings } from "@/lib/growthMemory";
import { getPageActivity } from "@/lib/pageActivity";
import { generateRealInsights } from "@/lib/realInsights";
import { detectOpportunities } from "@/lib/opportunities";
import type { GeneratedCompetitorIdeas } from "@/lib/contentAi";

const ideasPath = (businessId: string) => `/business/${businessId}/ideas`;

// Etapa 1: Claude crosses everything the system knows about the business and
// proposes what to sell, promote and communicate. Saved so the page shows
// the latest scan without spending again.
export async function scanOpportunities(businessId: string) {
  await requireBusinessAccess(businessId);
  const business = await prisma.business.findUniqueOrThrow({ where: { id: businessId }, include: { products: true } });
  const ai = businessClaude(business);
  if (!ai) redirect(`/business/${businessId}/settings?error=${encodeURIComponent("Agrega tu API key de Claude para detectar oportunidades.")}`);

  let failed: string | null = null;
  try {
    const country = detectCountry(business.location);
    const [learnings, lastIdeas, connection] = await Promise.all([
      campaignLearnings(businessId),
      prisma.competitorIdeaBatch.findFirst({ where: { businessId }, orderBy: { createdAt: "desc" } }),
      prisma.socialConnection.findUnique({ where: { businessId }, include: { pages: true } }),
    ]);
    const seasonal = upcomingSeasonal(country.code, business.location).map(
      (e) =>
        `${e.name} · ${e.date.toLocaleDateString("es", { day: "numeric", month: "long", timeZone: "UTC" })} · en ${e.daysUntil} días (preparar con ${e.leadDays} días de anticipación): ${e.angle}`
    );
    let competitorIdeas: string[] = [];
    if (lastIdeas) {
      try {
        const c = JSON.parse(lastIdeas.content) as GeneratedCompetitorIdeas;
        competitorIdeas = [...c.patrones.map((p) => `${p.tipo}: ${p.descripcion}`), ...c.oportunidades].slice(0, 8);
      } catch {
        competitorIdeas = [];
      }
    }
    const activity = connection ? await getPageActivity(connection.pages).catch(() => []) : [];
    const dataInsights = generateRealInsights(activity, business.products).map((i) =>
      [i.title, i.description, i.recommendation].filter(Boolean).join(" — ")
    );

    const content = await detectOpportunities(ai!, {
      business: toAiBusiness(business),
      seasonal,
      competitorIdeas,
      learnings,
      dataInsights,
      today: new Date().toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
    });
    await prisma.opportunityScan.create({
      data: { businessId, model: resolveClaudeModel(business.aiModel, "opportunities"), content: JSON.stringify(content) },
    });
  } catch (err) {
    failed = err instanceof Error ? err.message.slice(0, 300) : "No se pudieron detectar oportunidades.";
  }

  revalidatePath(ideasPath(businessId));
  redirect(failed ? `${ideasPath(businessId)}?scan_error=${encodeURIComponent(failed)}` : ideasPath(businessId));
}
