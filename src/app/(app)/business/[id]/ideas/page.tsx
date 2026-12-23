import Link from "next/link";
import { typicalClaudeCost } from "@/lib/aiCatalog";
import { CostChip } from "@/components/ui/CostChip";
import { Brain, Eye, CalendarDays, Radar } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/dal";
import { aiAvailable } from "@/lib/credits";
import { getPageActivity } from "@/lib/pageActivity";
import { generateRealInsights } from "@/lib/realInsights";
import { detectCountry, COUNTRY_NAME } from "@/lib/adLibrary";
import { upcomingSeasonal, seasonalCampaignGoal } from "@/lib/seasonal";
import { createCampaignFromObjective } from "../actions";
import { scanOpportunities } from "../opportunity-actions";
import { OPPORTUNITY_TYPE_LABEL, URGENCY_LABEL, type OpportunityScanContent } from "@/lib/opportunities";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Notice, Section, InsightCard, CompetitorSummary, AiRequired } from "@/components/business/sections";

// Etapa 1 · Detectar oportunidades: what to sell, which promotion to launch
// and what to communicate — Claude's scan of everything the system knows,
// the commercial dates coming up, competitors and the business's own data.
// Every opportunity becomes a campaign (etapa 2) with one click.
export default async function IdeasPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ campaign_error?: string; scan_error?: string }>;
}) {
  const { id } = await params;
  const { campaign_error: campaignError, scan_error: scanError } = await searchParams;
  const { business } = await requireBusinessAccess(id);

  const [connection, products, competitors, lastScan, ideaBatches] = await Promise.all([
    prisma.socialConnection.findUnique({ where: { businessId: id }, include: { pages: true } }),
    prisma.product.findMany({ where: { businessId: id } }),
    prisma.competitor.findMany({
      where: { businessId: id },
      orderBy: { createdAt: "asc" },
      include: { _count: { select: { posts: true } } },
    }),
    prisma.opportunityScan.findFirst({ where: { businessId: id }, orderBy: { createdAt: "desc" } }),
    prisma.competitorIdeaBatch.count({ where: { businessId: id } }),
  ]);

  const activity = connection ? await getPageActivity(connection.pages) : [];
  const insights = generateRealInsights(activity, products);
  const aiConfigured = await aiAvailable(id);
  const country = detectCountry(business.location);
  const seasonal = upcomingSeasonal(country.code, business.location);
  let scan: OpportunityScanContent | null = null;
  try {
    scan = lastScan ? (JSON.parse(lastScan.content) as OpportunityScanContent) : null;
  } catch {
    scan = null;
  }

  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <PageHeader
        eyebrow="1 · Detectar oportunidades"
        title="Oportunidades"
        description="Qué vender, qué promoción lanzar y qué necesita comunicar tu negocio: a partir de tu perfil, las fechas que vienen, tu competencia y lo que ya funcionó."
      />

      {campaignError && <Notice tone="danger">No se pudo crear la campaña: {campaignError}</Notice>}
      {scanError && <Notice tone="danger">No se pudieron detectar oportunidades: {scanError}</Notice>}

      <Section
        icon={Radar}
        title="Lo que conviene hacer ahora"
        className="mt-6"
        actions={
          aiConfigured ? (
            <form action={scanOpportunities.bind(null, id)} className="flex items-center gap-2">
              <CostChip usd={typicalClaudeCost(business.aiModel, "opportunities")} />
              <Button type="submit" size="sm" variant={scan ? "secondary" : "primary"}>
                {scan ? "Volver a analizar" : "Detectar oportunidades"}
              </Button>
            </form>
          ) : undefined
        }
      >
        {!aiConfigured ? (
          <AiRequired businessId={id} what="detectar oportunidades" />
        ) : !scan ? (
          <p className="text-sm text-muted">
            Claude revisa tu perfil y productos, las fechas comerciales, lo que hace tu competencia y los resultados de tus
            campañas, y te dice qué vender, qué promocionar y qué comunicar — cada oportunidad se convierte en campaña con
            un clic.
          </p>
        ) : (
          <>
            {scan.resumen && <p className="text-sm">{scan.resumen}</p>}
            <ul className="space-y-3">
              {scan.oportunidades.map((o) => (
                <li key={o.titulo}>
                  <Card className="p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="brand">{OPPORTUNITY_TYPE_LABEL[o.tipo]}</Badge>
                      <Badge tone={o.urgencia === "esta_semana" ? "warning" : "neutral"}>{URGENCY_LABEL[o.urgencia]}</Badge>
                    </div>
                    <p className="mt-2 font-medium">{o.titulo}</p>
                    <p className="mt-1 text-sm text-muted">{o.porQue}</p>
                    <form action={createCampaignFromObjective.bind(null, id)} className="mt-3">
                      <input type="hidden" name="goal" value={o.objetivo} />
                      <Button type="submit" size="sm">
                        Crear campaña: {o.objetivo.length > 60 ? `${o.objetivo.slice(0, 60)}…` : o.objetivo}
                      </Button>
                    </form>
                  </Card>
                </li>
              ))}
            </ul>
            <p className="text-xs text-faint">Analizado el {lastScan!.createdAt.toLocaleDateString("es")} con {lastScan!.model}.</p>
          </>
        )}
      </Section>

      <Section icon={CalendarDays} title="Fechas que vienen" className="mt-10">
        <p className="text-sm text-muted">
          Fechas comerciales y feriados de {COUNTRY_NAME[country.code] ?? country.code} en los próximos
          meses, con cuándo empezar a preparar el contenido.
          {!country.matched &&
            " No reconocimos el país en tu ubicación; usamos Ecuador. Corrígelo en Perfil si no es así."}
        </p>
        {seasonal.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No hay fechas importantes en las próximas semanas.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {seasonal.map((e) => (
              <li key={e.key + e.date.toISOString()} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {e.name}{" "}
                    <span className="text-sm font-normal text-muted">
                      · {e.date.toLocaleDateString("es", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })}
                      {" · "}
                      {e.daysUntil === 0 ? "hoy" : `en ${e.daysUntil} días`}
                    </span>
                  </p>
                  <p className="mt-0.5 text-sm text-muted">{e.angle}</p>
                  <p className="mt-0.5 text-xs">
                    {e.status === "prepare_now" ? (
                      <Badge tone="warning">Prepáralo ya</Badge>
                    ) : (
                      <span className="text-faint">
                        Empieza a preparar desde el{" "}
                        {e.prepareFrom.toLocaleDateString("es", { day: "numeric", month: "long", timeZone: "UTC" })}
                      </span>
                    )}
                  </p>
                </div>
                {aiConfigured && (
                  <form action={createCampaignFromObjective.bind(null, id)}>
                    <input type="hidden" name="goal" value={seasonalCampaignGoal(e)} />
                    <Button type="submit" size="sm" variant="secondary">
                      Crear campaña
                    </Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section
        icon={Eye}
        title="Lo que le funciona a tu competencia"
        className="mt-10"
        actions={
          <LinkButton href={`/business/${id}/competitors`} variant="secondary" size="sm">
            Abrir competencia
          </LinkButton>
        }
      >
        <CompetitorSummary businessId={id} competitors={competitors} />
        {competitors.length > 0 && (
          <p className="text-sm text-muted">
            {ideaBatches > 0
              ? `${ideaBatches} análisis de ideas generados. `
              : "Aún no generas ideas a partir de sus publicaciones. "}
            <Link href={`/business/${id}/competitors`} className="text-brand hover:underline">
              Generar ideas de video con evidencia →
            </Link>
          </p>
        )}
      </Section>

      <Section
        icon={Brain}
        title="Oportunidades en tus datos"
        className="mt-10"
        badge={insights.length > 0 ? <Badge tone="success">Datos en vivo</Badge> : undefined}
      >
        {insights.length > 0 ? (
          <div className="space-y-4">
            {insights.map((insight) => (
              <InsightCard
                key={insight.title + insight.description}
                insight={insight}
                businessId={id}
                aiConfigured={aiConfigured}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Brain}
            title={
              connection?.pages.length
                ? "Todavía no hay suficientes datos para detectar oportunidades"
                : "Conecta Facebook/Instagram para detectar oportunidades reales"
            }
            description="Solo mostramos oportunidades basadas en tus datos reales, nunca cifras de ejemplo."
            action={
              !connection?.pages.length ? (
                <LinkButton href={`/business/${id}/connections`} size="sm">
                  Ir a Conexiones
                </LinkButton>
              ) : undefined
            }
          />
        )}
      </Section>

    </main>
  );
}
