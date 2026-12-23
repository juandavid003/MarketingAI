import Link from "next/link";
import { typicalClaudeCost } from "@/lib/aiCatalog";
import { Megaphone } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/dal";
import { aiAvailable } from "@/lib/credits";
import { campaignFunnels } from "@/lib/growthMemory";
import { funnelStep, goalSuggestions } from "@/lib/campaignFunnel";
import type { GeneratedCampaign } from "@/lib/ai";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { CampaignCard, Panel } from "@/components/app/views";
import { Notice, AiRequired } from "@/components/business/sections";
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
    <main className="app-page">
      <PageHeader
        title="Campañas"
        description="De un objetivo a los resultados. Aquí ves en qué va cada una y qué sigue."
      />

      {campaignError && <Notice tone="danger">No se pudo crear la campaña: {campaignError}</Notice>}

      <Panel title="¿Qué quieres conseguir esta semana?" hint="Claude usa tu perfil y lo que funcionó antes." className="border-brand/30 shadow-sm">
        {aiConfigured ? (
          <GoalPicker
            businessId={id}
            suggestions={goalSuggestions(products.map((p) => p.name))}
            costUsd={typicalClaudeCost(business.aiModel, "campaign")}
          />
        ) : (
          <AiRequired businessId={id} what="crear campañas" />
        )}
        <p className="mt-3 text-sm text-muted">
          También puedes partir de una{" "}
          <Link href={`/business/${id}/ideas`} className="font-semibold text-brand hover:underline">
            oportunidad detectada
          </Link>
          .
        </p>
      </Panel>

      <h2 className="mt-8 text-xl font-extrabold tracking-tight">Tus campañas</h2>
      <div className="mt-3">
        {campaigns.length === 0 ? (
          <EmptyState icon={Megaphone} title="Todavía no tienes campañas" description="Crea la primera desde tu objetivo de esta semana." />
        ) : (
          <ul className="space-y-4">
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
                  <Card className="p-0">
                    <CampaignCard
                      title={c.title}
                      goal={meta}
                      stage={step.stage}
                      label={step.label}
                      next={step.next}
                      f={f}
                      href={`/business/${id}/campaigns/${c.id}`}
                      nextHref={`/business/${id}/${step.href}`}
                    />
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </main>
  );
}
