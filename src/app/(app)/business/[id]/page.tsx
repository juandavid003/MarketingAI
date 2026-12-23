import Link from "next/link";
import { ArrowRight, CalendarClock, CheckCircle2, Circle, Coins, MessageCircle, MousePointerClick, ShoppingBag } from "lucide-react";
import { typicalClaudeCost } from "@/lib/aiCatalog";
import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/dal";
import { creditBalance } from "@/lib/credits";
import { formatCredits, reelsFor } from "@/lib/plan";
import { profileCompleteness } from "@/lib/profileCompleteness";
import { isoDay, dayFromIso, addDays, daysAgo } from "@/lib/contentPlan";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { AiRequired, Notice } from "@/components/business/sections";
import { CampaignCard, DayBars, Panel, PanelLink, PlanRow, ProfileProgress, Stat, change } from "@/components/app/views";
import { NextStepCard } from "@/components/app/NextStepCard";
import { nextStep } from "@/lib/nextStep";
import { deleteDemoBusiness } from "@/app/(app)/onboarding/actions";
import { GoalPicker } from "@/components/business/GoalPicker";
import { goalSuggestions, funnelStep } from "@/lib/campaignFunnel";
import { campaignFunnels } from "@/lib/growthMemory";
import { clicksPerDay } from "@/lib/clicks";
import { detectCountry } from "@/lib/adLibrary";
import { upcomingSeasonal } from "@/lib/seasonal";

// Inicio: the next step, how the month is going, what to get this week, the
// campaigns in progress; beside them, setup and what is coming up.
export default async function BusinessOverviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ campaign_error?: string; error?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const { business, role } = await requireBusinessAccess(id);
  const isOwner = role === "owner";

  const today = dayFromIso(isoDay(new Date()))!;
  const since30 = daysAgo(30);
  const since60 = daysAgo(60);
  const [products, connection, campaigns, scheduled, links, upcoming, leads60, days, clicksBefore, recentCampaigns, funnels, balance, newLeads] =
    await Promise.all([
      prisma.product.findMany({ where: { businessId: id } }),
      prisma.socialPage.findFirst({ where: { connection: { businessId: id } }, select: { id: true } }),
      prisma.campaign.count({ where: { businessId: id } }),
      prisma.contentPlanItem.count({ where: { businessId: id, date: { gte: today } } }),
      prisma.trackedLink.count({ where: { businessId: id, archived: false } }),
      prisma.contentPlanItem.findMany({
        where: { businessId: id, date: { gte: today, lt: addDays(today, 7) } },
        orderBy: [{ date: "asc" }, { time: "asc" }],
        take: 6,
      }),
      prisma.lead.findMany({ where: { businessId: id, occurredAt: { gte: since60 } }, select: { status: true, occurredAt: true } }),
      clicksPerDay(id, 30),
      prisma.linkClick.count({ where: { link: { businessId: id }, createdAt: { gte: since60, lt: since30 } } }),
      prisma.campaign.findMany({ where: { businessId: id }, orderBy: { createdAt: "desc" }, take: 3, select: { id: true, title: true } }),
      campaignFunnels(id),
      creditBalance(id),
      prisma.lead.count({ where: { businessId: id, status: "new" } }),
    ]);
  const clicks30 = days.reduce((sum, d) => sum + d.value, 0);
  const recent = leads60.filter((l) => l.occurredAt >= since30);
  const before = leads60.filter((l) => l.occurredAt < since30);
  const won = (list: typeof leads60) => list.filter((l) => l.status === "won").length;
  const profile = profileCompleteness(business);

  const prepareNow = upcomingSeasonal(detectCountry(business.location).code, business.location).filter(
    (e) => e.status === "prepare_now"
  ).length;
  const aiConfigured = !balance.metered || balance.leftUsd > 0;

  const steps = [
    { done: profile.percent >= 80, label: `Completa el perfil del negocio (${profile.percent}%)`, href: `/business/${id}/profile` },
    // Connections are the owner's (lib/access.ts): a manager sees the step
    // but not a link to a page they can't open.
    {
      done: connection != null,
      label: isOwner ? "Conecta Facebook e Instagram" : "El dueño debe conectar Facebook e Instagram",
      href: isOwner ? `/business/${id}/connections` : null,
    },
    { done: campaigns > 0, label: "Crea tu primera campaña desde un objetivo", href: `/business/${id}/campaigns` },
    { done: scheduled > 0, label: "Planifica tus próximas publicaciones", href: `/business/${id}/calendar` },
    { done: links > 0, label: "Crea un enlace de WhatsApp medible", href: `/business/${id}/links` },
  ];
  const pending = steps.filter((s) => !s.done);

  const latest = recentCampaigns[0];
  const latestFunnel = latest && funnels.get(latest.id);
  const step = nextStep({
    isOwner,
    newLeads,
    profilePercent: profile.percent,
    outOfCredits: !aiConfigured,
    campaigns,
    connected: connection != null || business.isDemo,
    latest: latestFunnel ? { title: latest.title, step: funnelStep(latestFunnel, latest.id) } : null,
    scheduled,
  });

  return (
    <main className="app-page">
      <PageHeader
        title={business.name}
        description="Esto es lo que toca hoy y cómo te fue en los últimos 30 días."
      />

      <div className="space-y-2 empty:hidden">
        {business.isDemo && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-brand-soft px-4 py-2.5 text-sm">
            <p>
              <strong>Negocio de demostración.</strong> Los datos son inventados y nada se publica desde aquí.
            </p>
            {isOwner && (
              <form action={deleteDemoBusiness.bind(null, id)}>
                <Button type="submit" size="sm" variant="secondary">
                  Eliminar demo
                </Button>
              </form>
            )}
          </div>
        )}
        {sp.campaign_error && <Notice tone="danger">{sp.campaign_error}</Notice>}
        {sp.error && <Notice tone="danger">{sp.error}</Notice>}
      </div>

      <div className="mt-5">
        <NextStepCard businessId={id} step={step} />
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat icon={MousePointerClick} label="Clics" value={clicks30} delta={change(clicks30, clicksBefore)} hint="en tus enlaces" href={`/business/${id}/results`} />
        <Stat icon={MessageCircle} label="Consultas" value={recent.length} delta={change(recent.length, before.length)} hint="personas interesadas" href={`/business/${id}/leads`} />
        <Stat icon={ShoppingBag} label="Ventas" value={won(recent)} delta={change(won(recent), won(before))} hint="clientes ganados" href={`/business/${id}/results`} />
        <Stat icon={CalendarClock} label="Por publicar" value={scheduled} hint="en tu calendario" href={`/business/${id}/calendar`} />
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <Panel id="objetivo" title="¿Qué quieres conseguir esta semana?" hint="Elige un objetivo y Claude arma la campaña completa." className="scroll-mt-32 border-brand/30 shadow-sm">
            {aiConfigured ? (
              <GoalPicker
                businessId={id}
                suggestions={goalSuggestions(products.map((p) => p.name))}
                costUsd={typicalClaudeCost(business.aiModel, "campaign")}
              />
            ) : (
              <AiRequired businessId={id} what="crear campañas" />
            )}
          </Panel>

          {recentCampaigns.length > 0 && (
            <Panel title="Campañas en curso" action={<PanelLink href={`/business/${id}/campaigns`}>Ver todas</PanelLink>} bodyClassName="divide-y divide-border p-0">
              {recentCampaigns.map((c) => {
                const f = funnels.get(c.id);
                if (!f) return null;
                const step = funnelStep(f, c.id);
                return (
                  <CampaignCard
                    key={c.id}
                    title={c.title}
                    stage={step.stage}
                    label={step.label}
                    next={step.next}
                    f={f}
                    href={`/business/${id}/campaigns/${c.id}`}
                    nextHref={`/business/${id}/${step.href}`}
                  />
                );
              })}
            </Panel>
          )}

          {clicks30 > 0 && (
            <Panel title="Clics por día" hint="Últimos 30 días" action={<PanelLink href={`/business/${id}/results`}>Resultados</PanelLink>}>
              <DayBars days={days} unit="clics" />
            </Panel>
          )}
        </div>

        <div className="min-w-0 space-y-6">
          {pending.length > 0 && (
            <Panel title="Primeros pasos" action={<span className="text-sm font-semibold text-muted tabular-nums">{steps.length - pending.length} de {steps.length}</span>} bodyClassName="p-2">
              <ul className="text-sm">
                {steps.map((s) => {
                  const body = (
                    <>
                      {s.done ? <CheckCircle2 className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" /> : <Circle className="size-5 shrink-0 text-faint" />}
                      <span className={s.done ? "text-muted" : "font-semibold"}>{s.label}</span>
                    </>
                  );
                  return (
                    <li key={s.label}>
                      {s.href ? (
                        <Link href={s.href} className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-surface-2">
                          {body}
                        </Link>
                      ) : (
                        <span className="flex items-center gap-3 px-3 py-2">{body}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Panel>
          )}

          <Panel title="Próximos 7 días" action={<PanelLink href={`/business/${id}/calendar`}>Calendario</PanelLink>} bodyClassName="divide-y divide-border p-0">
            {upcoming.length === 0 ? (
              <p className="p-5 text-sm text-muted">No hay publicaciones programadas.</p>
            ) : (
              upcoming.map((item) => (
                <PlanRow
                  key={item.id}
                  item={item}
                  when={item.date.toLocaleDateString("es", { weekday: "short", day: "numeric", timeZone: "UTC" })}
                  href={`/business/${id}/calendar/${item.id}`}
                />
              ))
            )}
          </Panel>

          {prepareNow > 0 && (
            <Link href={`/business/${id}/ideas`} className="flex items-center gap-3 rounded-xl border border-border bg-surface p-4 text-sm font-semibold shadow-xs hover:border-brand/40">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-amber-100 font-extrabold text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">{prepareNow}</span>
              <span className="flex-1">{prepareNow === 1 ? "Fecha comercial para preparar ya" : "Fechas comerciales para preparar ya"}</span>
              <ArrowRight className="size-4 text-brand" />
            </Link>
          )}

          {balance.metered && (
            <Link href={`/business/${id}/billing#creditos`} className="block">
              <Card className="flex items-center gap-3 p-4 hover:border-brand/40">
                <Coins className="size-5 text-amber-600 dark:text-amber-300" />
                <div className="flex-1">
                  <p className="font-bold tracking-tight">{formatCredits(balance.leftUsd)} créditos disponibles</p>
                  <p className="text-sm text-muted">Unos {reelsFor(balance.leftUsd)} videos de 30 s</p>
                </div>
                <ArrowRight className="size-4 text-brand" />
              </Card>
            </Link>
          )}

          <ProfileProgress percent={profile.percent}>
            Mientras más sabe de tu negocio, mejor escribe.{" "}
            <Link href={`/business/${id}/profile`} className="font-semibold text-brand hover:underline">
              Editar perfil
            </Link>
          </ProfileProgress>
        </div>
      </div>
    </main>
  );
}
