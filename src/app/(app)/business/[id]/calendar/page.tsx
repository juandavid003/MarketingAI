import Link from "next/link";
import { CalendarPlus, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/dal";
import { aiAvailable } from "@/lib/credits";
import {
  FORMATS,
  PLAN_PLATFORMS,
  statusLabel,
  monthGrid,
  parseMonth,
  monthKey,
  isoDay,
  addDays,
  dayFromIso,
} from "@/lib/contentPlan";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Field";
import { PageHeader } from "@/components/ui/PageHeader";
import { Fold, MonthGrid, Panel, PlanRow, pillClass } from "@/components/app/views";
import { Notice, AiRequired } from "@/components/business/sections";
import { addPlanItem, generatePlan } from "../calendar-actions";
import { PlanItemForm } from "./PlanItemForm";

const dayLabel = (d: Date) => d.toLocaleDateString("es", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

// Manager de contenido: one calendar for every format and platform of this
// business — manual items, the AI planner, and distribution plans.
export default async function CalendarPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ month?: string; format?: string; error?: string; planned?: string; new?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const { business } = await requireBusinessAccess(id);
  const aiConfigured = await aiAvailable(id);

  const today = new Date();
  const todayIso = isoDay(today);
  const { year, month0 } = parseMonth(sp.month, today);
  const weeks = monthGrid(year, month0);
  const gridStart = dayFromIso(weeks[0][0])!;
  const gridEnd = addDays(dayFromIso(weeks[weeks.length - 1][6])!, 1);
  const formatFilter = FORMATS.some((f) => f.value === sp.format) ? sp.format : undefined;

  const [items, upcoming, campaigns, pieces, links] = await Promise.all([
    prisma.contentPlanItem.findMany({
      where: { businessId: id, date: { gte: gridStart, lt: gridEnd }, ...(formatFilter ? { format: formatFilter } : {}) },
      orderBy: [{ date: "asc" }, { time: "asc" }],
    }),
    prisma.contentPlanItem.findMany({
      where: { businessId: id, date: { gte: dayFromIso(todayIso)!, lt: addDays(dayFromIso(todayIso)!, 14) } },
      orderBy: [{ date: "asc" }, { time: "asc" }],
    }),
    prisma.campaign.findMany({ where: { businessId: id }, select: { id: true, title: true }, orderBy: { createdAt: "desc" } }),
    prisma.contentPiece.findMany({ where: { businessId: id }, select: { id: true, hook: true }, orderBy: { createdAt: "desc" } }),
    prisma.trackedLink.findMany({
      where: { businessId: id, archived: false },
      select: { id: true, label: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const byDay = new Map<string, typeof items>();
  for (const item of items) {
    const key = isoDay(item.date);
    byDay.set(key, [...(byDay.get(key) ?? []), item]);
  }
  const countByFormat = new Map<string, number>();
  for (const item of items) countByFormat.set(item.format, (countByFormat.get(item.format) ?? 0) + 1);

  const monthLabel = new Date(Date.UTC(year, month0, 1, 12)).toLocaleDateString("es", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const base = `/business/${id}/calendar`;
  const qs = (params: Record<string, string | undefined>) => {
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]).toString();
    return q ? `${base}?${q}` : base;
  };
  const current = monthKey(year, month0);
  const defaultPlatforms = business.mainPlatforms.length > 0 ? business.mainPlatforms : ["instagram", "facebook"];

  return (
    <main className="app-page">
      <PageHeader
        title="Calendario"
        description="Todo lo que publicas, de todas tus redes, en un solo lugar."
      />

      <div className="space-y-2">
        {sp.error && <Notice tone="danger">{sp.error}</Notice>}
        {sp.planned === "1" && <Notice tone="success">Agregamos el plan al calendario. Revisa y ajusta lo que quieras.</Notice>}
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Fold icon={CalendarPlus} title="Planificar con IA" hint="Llena de una a cuatro semanas." open={items.length === 0 && aiConfigured} className="open:lg:col-span-2">
          {aiConfigured ? (
            <form action={generatePlan.bind(null, id)} className="space-y-3 text-sm">
              <p className="text-muted">
                Combina formatos y usa tus campañas y guiones. Se agrega al calendario sin borrar lo que ya tienes.
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block space-y-1">
                  <span className="font-medium">Desde</span>
                  <Input name="start" type="date" required defaultValue={todayIso} />
                </label>
                <label className="block space-y-1">
                  <span className="font-medium">Semanas</span>
                  <Select name="weeks" defaultValue="2">
                    {[1, 2, 3, 4].map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </Select>
                </label>
                <label className="block space-y-1">
                  <span className="font-medium">Publicaciones/semana</span>
                  <Input name="postsPerWeek" type="number" min={1} max={14} defaultValue={4} />
                </label>
              </div>
              <fieldset className="flex flex-wrap gap-3">
                <legend className="mb-1 font-medium">Redes</legend>
                {PLAN_PLATFORMS.filter((p) => p.value !== "other").map((p) => (
                  <label key={p.value} className="flex items-center gap-1.5">
                    <input type="checkbox" name="platforms" value={p.value} defaultChecked={defaultPlatforms.includes(p.value)} />
                    {p.label}
                  </label>
                ))}
              </fieldset>
              <Textarea name="focus" rows={2} placeholder="Enfoque opcional: lanzamiento, temporada, promoción del mes..." />
              <Button type="submit">Generar plan</Button>
            </form>
          ) : (
            <AiRequired businessId={id} what="planificar automáticamente" />
          )}
        </Fold>

        <Fold icon={Plus} title="Agregar publicación" hint="Una pieza, el día que quieras." open={sp.new === "1"} className="open:lg:col-span-2">
          <div className="mt-3">
            <PlanItemForm
              action={addPlanItem.bind(null, id)}
              options={{ campaigns, pieces, links }}
              defaultDate={sp.month && sp.month !== todayIso.slice(0, 7) ? `${current}-01` : todayIso}
              submitLabel="Agregar al calendario"
            />
          </div>
        </Fold>
      </div>

      {/* Month navigation + format filter */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link href={qs({ month: monthKey(year, month0 - 1), format: formatFilter })} className="grid size-9 place-items-center rounded-lg border border-border bg-surface hover:border-border-strong" aria-label="Mes anterior">
            <ChevronLeft className="size-4" />
          </Link>
          <h2 className="min-w-44 text-center text-xl font-extrabold tracking-tight first-letter:uppercase">{monthLabel}</h2>
          <Link href={qs({ month: monthKey(year, month0 + 1), format: formatFilter })} className="grid size-9 place-items-center rounded-lg border border-border bg-surface hover:border-border-strong" aria-label="Mes siguiente">
            <ChevronRight className="size-4" />
          </Link>
          <Link href={qs({ format: formatFilter })} className={pillClass(false)}>
            Hoy
          </Link>
        </div>
        <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
          <Link
            href={qs({ month: current })}
            className={pillClass(!formatFilter)}
          >
            Todos ({items.length})
          </Link>
          {FORMATS.map((f) => (
            <Link
              key={f.value}
              href={qs({ month: current, format: f.value })}
              className={pillClass(formatFilter === f.value)}
            >
              {f.label.split(/ [/(]/)[0]}
              {!formatFilter && countByFormat.get(f.value) ? ` (${countByFormat.get(f.value)})` : ""}
            </Link>
          ))}
        </div>
      </div>

      {/* Month grid (desktop) */}
      <MonthGrid weeks={weeks} month0={month0} todayIso={todayIso} items={byDay} base={base} className="mt-4 hidden md:flex" />

      {/* Month list (mobile) */}
      <Card className="mt-4 divide-y divide-border overflow-hidden p-0 md:hidden">
        {items.length === 0 && <p className="p-5 text-sm text-muted">No hay publicaciones este mes.</p>}
        {items.map((item) => (
          <PlanRow key={item.id} href={`${base}/${item.id}`} item={item} when={dayLabel(item.date)} />
        ))}
      </Card>

      <Panel title="Próximos 14 días" className="mt-6" bodyClassName="divide-y divide-border p-0">
        {upcoming.length === 0 ? (
          <p className="p-5 text-sm text-muted">Nada programado. Planifica con IA o agrega una publicación.</p>
        ) : (
          upcoming.map((item) => (
            <PlanRow key={item.id} href={`${base}/${item.id}`} item={item} when={`${dayLabel(item.date)} · ${statusLabel(item.status)}`} />
          ))
        )}
      </Panel>
    </main>
  );
}
