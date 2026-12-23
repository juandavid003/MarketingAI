import Link from "next/link";
import { typicalClaudeCost } from "@/lib/aiCatalog";
import { Megaphone, Target, ArrowRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/dal";
import { aiAvailable } from "@/lib/credits";
import { campaignFunnels } from "@/lib/growthMemory";
import { funnelStep, goalSuggestions, conversionRate, type CampaignFunnel } from "@/lib/campaignFunnel";
import type { GeneratedCampaign } from "@/lib/ai";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Notice, Section, AiRequired } from "@/components/business/sections";
import { GoalPicker } from "@/components/business/GoalPicker";

// Etapa 2 · Crear campañas. A campaign starts from what the owner wants to
// get this week and runs the whole cycle: content → publication → capture
// (WhatsApp, form, bookings) → results. Each row shows where it is and the
// next step.
export default async function CampaignsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ campaign_error?: string }>;
}) {
  const { id } = await params;
  const { campaign_error: campaignError } = await searchParams;
  const { business } = await requireBusinessAccess(id);

  const [campaigns, products, funnels] = await Promise.all([
    prisma.campaign.findMany({
      where: { businessId: id },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, content: true, createdAt: true },
    }),
    prisma.product.findMany({ where: { businessId: id }, select: { name: true } }),
    campaignFunnels(id),
  ]);
  const aiConfigured = await aiAvailable(id);

  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <PageHeader
        eyebrow="2 · Crear campañas"
        title="Campañas"
        description="Cada campaña nace de lo que quieres conseguir y recorre todo el ciclo: contenido, publicación, captación por WhatsApp o formulario, y resultados."
      />

      {campaignError && <Notice tone="danger">No se pudo crear la campaña: {campaignError}</Notice>}

      <Section icon={Target} title="¿Qué quieres conseguir esta semana?" className="mt-6">
        {aiConfigured ? (
          <GoalPicker
            businessId={id}
            suggestions={goalSuggestions(products.map((p) => p.name))}
            costUsd={typicalClaudeCost(business.aiModel, "campaign")}
          />
        ) : (
          <AiRequired businessId={id} what="crear campañas" />
        )}
        <p className="text-xs text-faint">
          Claude usa el perfil de tu negocio y lo que funcionó en tus campañas anteriores. También puedes partir de una{" "}
          <Link href={`/business/${id}/ideas`} className="text-brand hover:underline">
            oportunidad detectada
          </Link>
          .
        </p>
      </Section>

      <Section icon={Megaphone} title="Tus campañas" className="mt-10">
        {campaigns.length === 0 ? (
          <EmptyState icon={Megaphone} title="Todavía no tienes campañas" description="Crea la primera desde tu objetivo de esta semana." />
        ) : (
          <ul className="space-y-3">
            {campaigns.map((c) => {
              const f = funnels.get(c.id)!;
              const step = funnelStep(f, c.id);
              let meta: string | undefined;
              try {
                meta = (JSON.parse(c.content) as GeneratedCampaign).meta;
              } catch {
                meta = undefined;
              }
              return (
                <li key={c.id}>
                  <Card className="p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <Link href={`/business/${id}/campaigns/${c.id}`} className="min-w-0 flex-1 font-medium hover:text-brand">
                        {c.title}
                      </Link>
                      <Badge tone={step.stage === 4 && f.leads > 0 ? "success" : "brand"}>
                        {step.stage}. {step.label}
                      </Badge>
                    </div>
                    {meta && <p className="mt-1 text-sm text-muted">Meta: {meta}</p>}
                    <FunnelRow f={f} />
                    <Link
                      href={`/business/${id}/${step.href}`}
                      className="mt-2 inline-flex items-center gap-1 text-sm text-brand hover:underline"
                    >
                      {step.next} <ArrowRight className="size-3.5" />
                    </Link>
                    <p className="mt-1 text-xs text-faint">Creada el {c.createdAt.toLocaleDateString("es")}</p>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </Section>
    </main>
  );
}

function FunnelRow({ f }: { f: CampaignFunnel }) {
  const rate = conversionRate(f.clicks, f.leads);
  const cells = [
    { label: "Piezas", value: f.pieces },
    { label: "Publicadas", value: f.published },
    { label: "Clics", value: f.clicks },
    { label: "Consultas", value: f.leads },
    { label: "Ventas", value: f.won },
  ];
  return (
    <dl className="mt-3 grid grid-cols-5 gap-1 text-center">
      {cells.map((c) => (
        <div key={c.label} className="rounded-md bg-black/[0.03] py-1.5 dark:bg-white/[0.04]">
          <dt className="text-[11px] text-muted">{c.label}</dt>
          <dd className="text-base font-semibold tabular-nums">{c.value}</dd>
        </div>
      ))}
      {rate != null && <p className="col-span-5 mt-1 text-xs text-muted">{rate}% de los clics se convirtió en consulta</p>}
    </dl>
  );
}
