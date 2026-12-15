import Link from "next/link";
import { typicalClaudeCost } from "@/lib/aiCatalog";
import { CheckCircle2, Circle, ArrowRight, Sparkles, Coins } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/dal";
import { OBJECTIVES } from "@/lib/constants";
import { profileCompleteness } from "@/lib/profileCompleteness";
import { formatInfo, platformLabel, isoDay, dayFromIso, addDays, daysAgo } from "@/lib/contentPlan";
import { Card } from "@/components/ui/Card";
import { LinkButton } from "@/components/ui/Button";
import { Notice, Detail } from "@/components/business/sections";
import { MODULE_GROUPS, moduleHref } from "@/components/business/modules";
import { Button } from "@/components/ui/Button";
import { deleteDemoBusiness } from "@/app/(app)/onboarding/actions";
import { GoalPicker } from "@/components/business/GoalPicker";
import { AiRequired } from "@/components/business/sections";
import { goalSuggestions, funnelStep } from "@/lib/campaignFunnel";
import { campaignFunnels } from "@/lib/growthMemory";
import { usageForMonth } from "@/lib/aiUsageServer";
import { formatUsd } from "@/lib/aiUsage";
import { detectCountry } from "@/lib/adLibrary";
import { upcomingSeasonal } from "@/lib/seasonal";

// Resumen: "¿Qué quieres conseguir esta semana?" first, then the marketing
// cycle of the business in its four stages (detect → create → distribute →
// learn), the campaigns in progress with their next step, and setup.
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
  const [products, connection, counts, upcoming, leads30, clicks30, recentCampaigns, funnels, usage] = await Promise.all([
    prisma.product.findMany({ where: { businessId: id } }),
    prisma.socialPage.findFirst({ where: { connection: { businessId: id } }, select: { id: true } }),
    Promise.all([
      prisma.campaign.count({ where: { businessId: id } }),
      prisma.contentPiece.count({ where: { businessId: id } }),
      prisma.contentPiece.count({ where: { businessId: id, strategy: { not: null } } }),
      prisma.contentPlanItem.count({ where: { businessId: id, date: { gte: today } } }),
      prisma.videoAsset.count({ where: { businessId: id } }),
      prisma.trackedLink.count({ where: { businessId: id, archived: false } }),
      prisma.competitor.count({ where: { businessId: id } }),
      prisma.publishJob.count({ where: { businessId: id, status: "scheduled" } }),
    ]),
    prisma.contentPlanItem.findMany({
      where: { businessId: id, date: { gte: today, lt: addDays(today, 7) } },
      orderBy: [{ date: "asc" }, { time: "asc" }],
      take: 6,
    }),
    prisma.lead.findMany({ where: { businessId: id, occurredAt: { gte: since30 } }, select: { status: true } }),
    prisma.linkClick.count({ where: { link: { businessId: id }, createdAt: { gte: since30 } } }),
    prisma.campaign.findMany({ where: { businessId: id }, orderBy: { createdAt: "desc" }, take: 3, select: { id: true, title: true } }),
    campaignFunnels(id),
    isOwner ? usageForMonth(id) : null,
  ]);
  const [campaigns, pieces, plans, scheduled, videos, links, competitors, queued] = counts;
  const won30 = leads30.filter((l) => l.status === "won").length;
  const profile = profileCompleteness(business);
  const objectiveLabel = OBJECTIVES.find((o) => o.value === business.objective)?.label ?? business.objective;

  const prepareNow = upcomingSeasonal(detectCountry(business.location).code, business.location).filter(
    (e) => e.status === "prepare_now"
  ).length;
  const aiConfigured = business.aiApiKeyEncrypted != null;

  const steps = [
    { done: profile.percent >= 80, label: `Completa el perfil del negocio (${profile.percent}%)`, href: `/business/${id}/profile` },
    // Keys and connections are the owner's (lib/access.ts): a manager sees
    // the step but not a link to a page they can't open.
    {
      done: aiConfigured,
      label: isOwner ? "Agrega tu API key de Claude" : "El dueño debe agregar la key de Claude",
      href: isOwner ? `/business/${id}/settings` : null,
    },
    {
      done: business.higgsfieldApiKeyEncrypted != null,
      label: isOwner ? "Agrega tu key de Higgsfield (videos e imágenes con IA)" : "El dueño debe agregar la key de Higgsfield",
      href: isOwner ? `/business/${id}/settings` : null,
    },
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

  const moduleStat: Record<string, string> = {
    opportunities: `${prepareNow} fechas para preparar ya · ${competitors} competidores`,
    create: `${campaigns} campañas · ${pieces} guiones · ${plans} con creativos · ${videos} videos`,
    distribute: `${scheduled} publicaciones próximas · ${queued} programadas · ${links} enlaces`,
    learn: `${clicks30} clics · ${leads30.length} consultas · ${won30} ventas (30 días)`,
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 md:px-8">
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-brand">
        {business.industry} · {business.location}
      </p>
      <h1 className="mt-1.5 text-[28px] leading-tight font-bold tracking-tight">{business.name}</h1>

      {business.isDemo && (
        <Card className="mt-4 flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
          <p className="min-w-0 flex-1 text-muted">
            <strong className="text-foreground">Negocio de demostración.</strong> Los datos son inventados para que
            recorras los módulos. Nada se publica desde aquí.
          </p>
          {isOwner && (
            <form action={deleteDemoBusiness.bind(null, id)}>
              <Button type="submit" size="sm" variant="secondary">
                Eliminar demo
              </Button>
            </form>
          )}
        </Card>
      )}

      <div className="mt-4 space-y-2">
        {sp.campaign_error && <Notice tone="danger">{sp.campaign_error}</Notice>}
        {sp.error && <Notice tone="danger">{sp.error}</Notice>}
      </div>

      <Card className="relative mt-6 overflow-hidden p-6">
        <div className="bg-grid pointer-events-none absolute inset-0 opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent_70%)]" />
        <div className="brand-gradient pointer-events-none absolute -right-24 -top-24 size-64 rounded-full opacity-[0.12] blur-3xl" />
        <div className="relative">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand">
            <Sparkles className="size-3.5" /> Empieza aquí
          </p>
          <p className="mt-3 text-xl font-bold tracking-tight">¿Qué quieres conseguir esta semana?</p>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Elige un objetivo y Claude arma la campaña completa: estrategia, piezas, captación por WhatsApp y cómo medirla.
          </p>
        </div>
        <div className="relative mt-5">
          {aiConfigured ? (
            <GoalPicker
            businessId={id}
            suggestions={goalSuggestions(products.map((p) => p.name))}
            costUsd={typicalClaudeCost(business.aiModel, "campaign")}
          />
          ) : (
            <AiRequired businessId={id} what="crear campañas" />
          )}
        </div>
      </Card>

      {recentCampaigns.length > 0 && (
        <section className="mt-6">
          <div className="flex items-center justify-between">
            <h2 className="font-medium">Campañas en curso</h2>
            <Link href={`/business/${id}/campaigns`} className="text-sm text-brand hover:underline">
              Ver todas
            </Link>
          </div>
          <ul className="mt-2 divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
            {recentCampaigns.map((c) => {
              const f = funnels.get(c.id);
              const step = f ? funnelStep(f, c.id) : null;
              return (
                <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm hover:bg-surface-2">
                  <Link href={`/business/${id}/campaigns/${c.id}`} className="min-w-0 flex-1 truncate font-medium hover:text-brand">
                    {c.title}
                  </Link>
                  {step && (
                    <Link href={`/business/${id}/${step.href}`} className="text-muted hover:text-brand">
                      {step.stage}. {step.label} →
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {pending.length > 0 && (
        <Card className="mt-6 p-5">
          <p className="font-medium">Primeros pasos con {business.name}</p>
          <ul className="mt-3 space-y-2 text-sm">
            {steps.map((s) => (
              <li key={s.label}>
                {s.href ? (
                  <Link href={s.href} className={`flex items-center gap-2 ${s.done ? "text-muted line-through" : "hover:text-brand"}`}>
                    {s.done ? <CheckCircle2 className="size-4 text-green-600" /> : <Circle className="size-4 text-faint" />}
                    {s.label}
                  </Link>
                ) : (
                  <span className={`flex items-center gap-2 ${s.done ? "text-muted line-through" : "text-muted"}`}>
                    {s.done ? <CheckCircle2 className="size-4 text-green-600" /> : <Circle className="size-4 text-faint" />}
                    {s.label}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="font-medium">Próximos 7 días</p>
            <Link href={`/business/${id}/calendar`} className="text-sm text-brand hover:underline">
              Calendario
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <p className="mt-2 text-sm text-muted">No hay publicaciones programadas.</p>
          ) : (
            <ul className="mt-2 space-y-1.5 text-sm">
              {upcoming.map((item) => (
                <li key={item.id}>
                  <Link href={`/business/${id}/calendar/${item.id}`} className="flex items-center gap-2 hover:text-brand">
                    <span className="w-14 shrink-0 text-xs text-muted">
                      {item.date.toLocaleDateString("es", { weekday: "short", day: "numeric", timeZone: "UTC" })}
                    </span>
                    <span className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium ${formatInfo(item.format).color}`}>
                      {formatInfo(item.format).label}
                    </span>
                    <span className="truncate">{item.title}</span>
                    <span className="ml-auto hidden shrink-0 text-xs text-faint sm:inline">{platformLabel(item.platform)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="font-medium">Últimos 30 días</p>
            <Link href={`/business/${id}/results`} className="text-sm text-brand hover:underline">
              Resultados
            </Link>
          </div>
          <dl className="mt-3 grid grid-cols-3 gap-2">
            {[
              ["Clics", clicks30],
              ["Leads", leads30.length],
              ["Clientes", won30],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg bg-surface-2 px-3 py-2.5 ring-1 ring-border ring-inset">
                <dt className="text-xs font-medium text-muted">{label}</dt>
                <dd className="mt-0.5 text-2xl font-bold tracking-tight tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>

      {MODULE_GROUPS.slice(0, 1).map((group) => (
        <section key={group.label} className="mt-10">
          <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-faint">Tu {group.label.toLowerCase()}</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {group.modules.map((mod) => (
              <Link key={mod.key} href={moduleHref(id, mod, role)} className="group">
                <Card className="h-full p-5 transition-all group-hover:-translate-y-0.5 group-hover:border-brand/40 group-hover:shadow-md">
                  <div className="flex items-center gap-3">
                    <span className="grid size-9 place-items-center rounded-lg bg-brand-soft text-brand">
                      <mod.icon className="size-[18px]" />
                    </span>
                    <p className="font-semibold tracking-tight">
                      {mod.step != null && <span className="mr-1 text-faint">{mod.step}.</span>}
                      {mod.label}
                    </p>
                    <ArrowRight className="ml-auto size-4 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-brand" />
                  </div>
                  <p className="mt-2.5 text-sm text-muted">{mod.description}</p>
                  {moduleStat[mod.key] && <p className="mt-3 text-xs font-medium text-faint">{moduleStat[mod.key]}</p>}
                </Card>
              </Link>
            ))}
          </div>
        </section>
      ))}

      {usage && (
        <Link href={`/business/${id}/settings`} className="group mt-6 block">
          <Card className="flex flex-wrap items-center gap-x-6 gap-y-3 p-5 transition-all group-hover:border-brand/40 group-hover:shadow-md">
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                <Coins className="size-[18px]" />
              </span>
              <div>
                <p className="font-semibold tracking-tight">Consumo de IA este mes</p>
                <p className="text-xs text-muted">En tus propias cuentas · con modelos recomendados</p>
              </div>
            </div>
            <div className="flex flex-1 flex-wrap items-center gap-x-6 gap-y-1 text-sm">
              <span>
                <span className="text-muted">Claude </span>
                <span className="font-bold tabular-nums">{formatUsd(usage.claude.costUsd)}</span>
              </span>
              <span>
                <span className="text-muted">Higgsfield </span>
                <span className="font-bold tabular-nums">{formatUsd(usage.higgsfield.costUsd)}</span>
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-sm font-semibold text-brand">
              IA y consumo <ArrowRight className="size-4" />
            </span>
          </Card>
        </Link>
      )}

      <section className="mt-12 space-y-5 border-t border-border pt-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-medium text-muted">
            Lo que el sistema sabe de tu negocio · perfil completo al {profile.percent}%
          </h2>
          <LinkButton href={`/business/${id}/profile`} variant="secondary" size="sm">
            Editar perfil
          </LinkButton>
        </div>
        <Detail label="¿Qué vende?" value={business.description} />
        <Detail label="Audiencia objetivo" value={business.targetAudience} />
        <Detail label="Objetivo principal" value={objectiveLabel} />
        {products.length > 0 && (
          <div>
            <p className="text-sm font-medium text-muted">Productos / servicios</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {products.map((product) => (
                <li key={product.id} className="rounded-full border border-border px-3 py-1 text-sm">
                  {product.name}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </main>
  );
}
