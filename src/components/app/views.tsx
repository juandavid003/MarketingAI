import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Check, ChevronDown, Film, Play } from "lucide-react";
import { NetworkIcon, NETWORK_NAME, type Network } from "@/components/NetworkIcon";
import { Badge } from "@/components/ui/Badge";
import { Card, ownPadding } from "@/components/ui/Card";
import { cn } from "@/components/ui/cn";
import { formatInfo, platformLabel, statusLabel } from "@/lib/planCalendar";
import type { CampaignFunnel } from "@/lib/campaignFunnel";

// What the app is made of: figures, campaigns, calendar, scripts, videos,
// publications. The pages of the app pass real data; the landing page passes
// a sample business, so what a visitor sees is the product itself. Without
// `href` a piece is just drawn, not a link. Widths follow the container, not
// the screen, so they also fit the landing's scaled window.

type Icon = React.ComponentType<{ className?: string }>;
type Tone = "neutral" | "success" | "warning" | "danger" | "brand";

function MaybeLink({ href, className, children, title }: { href?: string; className?: string; children: React.ReactNode; title?: string }) {
  return href ? (
    <Link href={href} className={className} title={title}>
      {children}
    </Link>
  ) : (
    <div className={className} title={title}>
      {children}
    </div>
  );
}

const isNetwork = (v: string): v is Network => v in NETWORK_NAME;

export function Panel({
  title,
  hint,
  action,
  className,
  bodyClassName,
  id,
  children,
}: {
  title: React.ReactNode;
  hint?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  id?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={cn("overflow-hidden rounded-xl border border-border bg-surface shadow-xs", className)}>
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border px-5 py-3.5">
        <div className="min-w-0">
          <h2 className="font-bold tracking-tight">{title}</h2>
          {hint && <p className="text-sm text-muted">{hint}</p>}
        </div>
        {action}
      </header>
      <div className={cn(!ownPadding(bodyClassName) && "p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

export function PanelLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
      {children} <ArrowRight className="size-3.5" />
    </Link>
  );
}

// Change against the period before; null when there is nothing to compare.
export function change(now: number, before: number): number | null {
  return before > 0 ? Math.round(((now - before) / before) * 100) : null;
}

export function Stat({
  icon: Icon,
  label,
  value,
  hint,
  delta,
  href,
}: {
  icon: Icon;
  label: string;
  value: number | string;
  hint?: string;
  delta?: number | null;
  href?: string;
}) {
  return (
    <MaybeLink
      href={href}
      className={cn("block rounded-xl border border-border bg-surface p-4 shadow-xs", href && "transition-[border-color,box-shadow] hover:border-brand/40 hover:shadow-md")}
    >
      <p className="flex items-center justify-between gap-2 text-sm font-medium text-muted">
        <span className="truncate">{label}</span>
        <Icon className="size-[18px] shrink-0 text-brand" />
      </p>
      <p className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums">{value}</p>
      <p className="mt-1 flex min-h-5 items-center gap-1 text-xs text-muted">
        {delta != null && delta !== 0 && (
          <span className={cn("inline-flex items-center font-bold", delta > 0 ? "text-emerald-700 dark:text-emerald-300" : "text-red-700 dark:text-red-300")}>
            {delta > 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
            {Math.abs(delta)}%
          </span>
        )}
        {hint}
      </p>
    </MaybeLink>
  );
}

// From click to sale, each bar against the clicks (or the largest figure).
export function FunnelBars({ clicks, leads, won }: { clicks: number; leads: number; won: number }) {
  const max = Math.max(clicks, leads, won, 1);
  const rows = [
    { label: "Clics", value: clicks, note: "llegaron desde tus publicaciones" },
    { label: "Consultas", value: leads, note: clicks > 0 ? `${Math.round((leads / clicks) * 100)}% de los clics` : "" },
    { label: "Ventas", value: won, note: leads > 0 ? `${Math.round((won / leads) * 100)}% de las consultas` : "" },
  ];
  return (
    <dl className="space-y-4">
      {rows.map((r) => (
        <div key={r.label}>
          <dt className="flex items-baseline justify-between gap-3 text-sm">
            <span>
              <strong className="font-bold">{r.label}</strong> <span className="text-muted">{r.note}</span>
            </span>
          </dt>
          <dd className="mt-1.5 flex items-center gap-3">
            <span className="h-3 flex-1 overflow-hidden rounded bg-brand-soft">
              <span className="animate-grow-x block h-full rounded bg-brand" style={{ width: `${(r.value / max) * 100}%`, animationDuration: "700ms" }} />
            </span>
            <span className="w-10 text-right font-bold tabular-nums">{r.value}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

// One figure per day. Each day answers to the pointer over its full height.
export function DayBars({ days, unit }: { days: { label: string; value: number }[]; unit: string }) {
  const max = Math.max(...days.map((d) => d.value), 1);
  const total = days.reduce((s, d) => s + d.value, 0);
  return (
    <div role="img" aria-label={`${total} ${unit} en ${days.length} días; el mejor día, ${max}`}>
      <div className="flex h-36 items-end gap-0.5 border-b border-border-strong">
        {days.map((d, i) => (
          <div key={i} className="group relative flex h-full flex-1 items-end">
            <span
              className={cn("animate-grow-y block w-full rounded-t", d.value > 0 ? "bg-brand group-hover:bg-brand-hover" : "bg-border")}
              style={{ height: d.value > 0 ? `${Math.max(4, (d.value / max) * 100)}%` : "2px" }}
            />
            <span
              className={cn(
                "pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded-md bg-foreground px-2 py-1 text-xs font-semibold whitespace-nowrap text-background group-hover:block",
                i > days.length / 2 ? "right-0" : "left-0"
              )}
            >
              {d.label}: {d.value}
            </span>
          </div>
        ))}
      </div>
      <p className="mt-1.5 flex justify-between text-xs text-muted">
        <span>{days[0]?.label}</span>
        <span>{days.at(-1)?.label}</span>
      </p>
    </div>
  );
}

const STAGES = ["Idea", "Contenido", "Publicación", "Resultados"];

export function CampaignCard({
  title,
  goal,
  stage,
  label,
  next,
  f,
  href,
  nextHref,
}: {
  title: string;
  goal?: string;
  stage: 1 | 2 | 3 | 4;
  label: string;
  next?: string;
  f: Pick<CampaignFunnel, "pieces" | "published" | "clicks" | "leads" | "won">;
  href?: string;
  nextHref?: string;
}) {
  const cells: [string, number][] = [
    ["Piezas", f.pieces],
    ["Publicadas", f.published],
    ["Clics", f.clicks],
    ["Consultas", f.leads],
    ["Ventas", f.won],
  ];
  return (
    <div className="@container p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <MaybeLink href={href} className={cn("block font-bold tracking-tight", href && "hover:text-brand")}>
            {title}
          </MaybeLink>
          {goal && <p className="mt-0.5 text-sm text-muted">Meta: {goal}</p>}
        </div>
        <Badge tone={stage === 4 && f.leads > 0 ? "success" : "brand"}>{label}</Badge>
      </div>
      <div className="mt-4 grid gap-4 @2xl:grid-cols-[1fr_1.25fr] @2xl:items-end @2xl:gap-8">
        <ol className="grid grid-cols-4 gap-1.5" aria-label={`Etapa ${stage} de 4: ${STAGES[stage - 1]}`}>
          {STAGES.map((s, i) => (
            <li key={s} className={cn("text-[11px] @sm:text-xs", i + 1 === stage ? "font-bold" : "text-muted")}>
              <span className={cn("mb-1.5 block h-1.5 rounded-full", i < stage ? "bg-brand" : "bg-border")} />
              <span className="block truncate">{s}</span>
            </li>
          ))}
        </ol>
        <dl className="grid grid-cols-5 divide-x divide-border text-center">
          {cells.map(([l, v]) => (
            <div key={l} className="px-0.5">
              <dd className="text-lg leading-tight font-extrabold tabular-nums">{v}</dd>
              <dt className="truncate text-[11px] text-muted @sm:text-xs">{l}</dt>
            </div>
          ))}
        </dl>
      </div>
      {next && (
        <MaybeLink href={nextHref} className={cn("mt-4 flex w-fit items-center gap-1.5 text-sm font-semibold text-brand", nextHref && "hover:underline")}>
          {next} <ArrowRight className="size-3.5 shrink-0" />
        </MaybeLink>
      )}
    </div>
  );
}

export type PlanEntry = { id: string; time: string | null; format: string; platform: string; title: string; status: string };

const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

export function MonthGrid({
  weeks,
  month0,
  todayIso,
  items,
  base,
  className,
}: {
  weeks: string[][]; // ISO days, Monday first (lib/planCalendar.ts monthGrid)
  month0: number;
  todayIso: string;
  items: Map<string, PlanEntry[]>;
  base?: string; // where an entry opens: `${base}/${id}`
  className?: string;
}) {
  return (
    <div className={cn("@container flex flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-xs", className)}>
      <div className="grid grid-cols-7 border-b border-border bg-surface-2 text-xs font-semibold text-muted">
        {WEEKDAYS.map((d) => (
          <div key={d} className="px-2 py-2">
            <span className="@max-lg:hidden">{d}</span>
            <span className="@lg:hidden">{d[0]}</span>
          </div>
        ))}
      </div>
      {weeks.map((week) => (
        <div key={week[0]} className="grid flex-1 grid-cols-7 border-b border-border last:border-b-0">
          {week.map((day) => {
            const inMonth = Number(day.slice(5, 7)) - 1 === month0;
            return (
              <div
                key={day}
                className={cn("min-w-0 border-r border-border p-1.5 last:border-r-0 @2xl:min-h-26", !inMonth && "bg-surface-2 text-faint")}
              >
                <p
                  className={cn(
                    "grid size-6 place-items-center text-xs font-semibold tabular-nums",
                    day === todayIso ? "rounded-full bg-brand text-brand-foreground" : inMonth ? "text-muted" : ""
                  )}
                >
                  {Number(day.slice(8))}
                </p>
                <div className="mt-1 space-y-1">
                  {(items.get(day) ?? []).map((item) => (
                    <PlanChip key={item.id} item={item} href={base && `${base}/${item.id}`} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function PlanChip({ item, href }: { item: PlanEntry; href?: string }) {
  const f = formatInfo(item.format);
  return (
    <MaybeLink
      href={href}
      title={`${item.title} · ${f.label} · ${platformLabel(item.platform)} · ${statusLabel(item.status)}`}
      className={cn("flex items-center gap-1 rounded-md px-1 py-1 text-[11px] font-semibold @max-lg:justify-center", f.color, href && "hover:ring-1 hover:ring-current/30")}
    >
      {isNetwork(item.platform) && <NetworkIcon network={item.platform} className="size-4 rounded" />}
      <span className="min-w-0 flex-1 truncate @max-lg:hidden">{item.title}</span>
      {item.status === "published" && <Check className="size-3 shrink-0 @max-lg:hidden" aria-label="Publicado" />}
    </MaybeLink>
  );
}

export function PlanRow({ when, item, href }: { when: string; item: PlanEntry; href?: string }) {
  const f = formatInfo(item.format);
  return (
    <MaybeLink href={href} className={cn("flex items-center gap-3 px-5 py-3 text-sm", href && "hover:bg-surface-2")}>
      {isNetwork(item.platform) ? <NetworkIcon network={item.platform} className="size-8" /> : <span className="size-8 rounded-lg bg-brand-soft" />}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{item.title}</span>
        <span className="block truncate text-xs text-muted">
          {when}
          {item.time ? ` · ${item.time}` : ""}
        </span>
      </span>
      <span className={cn("shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold", f.color)}>{f.label.split(" ")[0]}</span>
    </MaybeLink>
  );
}

export function ScriptRow({ hook, meta, status, tone, href }: { hook: string; meta: string; status: string; tone: Tone; href?: string }) {
  return (
    <MaybeLink href={href} className={cn("group flex items-center gap-4 px-5 py-3.5", href && "hover:bg-surface-2")}>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">“{hook}”</span>
        <span className="block truncate text-sm text-muted first-letter:uppercase">{meta}</span>
      </span>
      <Badge tone={tone} className="shrink-0">
        {status}
      </Badge>
    </MaybeLink>
  );
}

export function VideoTile({
  title,
  meta,
  status,
  tone,
  thumb,
  cover,
  href,
}: {
  title: string;
  meta: string;
  status: string;
  tone: Tone;
  thumb?: string | null; // image URL
  cover?: React.ReactNode; // drawn instead of an image
  href?: string;
}) {
  return (
    <MaybeLink
      href={href}
      className={cn("group block min-w-0 overflow-hidden rounded-xl border border-border bg-surface shadow-xs", href && "transition-[border-color,box-shadow] hover:border-brand/40 hover:shadow-md")}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-noche">
        {cover}
        {/* eslint-disable-next-line @next/next/no-img-element -- private file served by the app */}
        {thumb && <img src={thumb} alt="" loading="lazy" className="size-full object-cover" />}
        {!thumb && !cover && <Film className="absolute inset-0 m-auto size-8 text-white/40" aria-hidden />}
        {tone === "success" && (
          <span className="absolute inset-0 m-auto grid size-11 place-items-center rounded-full bg-white/90 text-noche transition-transform group-hover:scale-110">
            <Play className="size-5 translate-x-px fill-current" aria-hidden />
          </span>
        )}
      </div>
      <div className="p-3.5">
        <p className="truncate font-semibold">{title}</p>
        <div className="mt-1 flex items-center justify-between gap-2">
          <p className="truncate text-xs text-muted">{meta}</p>
          <Badge tone={tone} className="shrink-0">
            {status}
          </Badge>
        </div>
      </div>
    </MaybeLink>
  );
}

export function PublicationRow({
  platform,
  destination,
  detail,
  when,
  status,
  tone,
  children,
}: {
  platform: string;
  destination: string;
  detail: string;
  when: React.ReactNode;
  status: string;
  tone: Tone;
  children?: React.ReactNode;
}) {
  return (
    <div className="px-5 py-4 text-sm">
      <div className="flex items-center gap-3">
        {isNetwork(platform) ? <NetworkIcon network={platform} className="size-9" /> : <span className="size-9 rounded-lg bg-brand-soft" />}
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{destination}</p>
          <p className="truncate text-xs text-muted">{detail}</p>
        </div>
        <div className="shrink-0 text-right">
          <Badge tone={tone}>{status}</Badge>
          <p className="mt-1 text-xs text-muted">{when}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

export function ProfileProgress({ percent, children }: { percent: number; children?: React.ReactNode }) {
  return (
    <Card>
      <p className="flex items-baseline justify-between gap-3 font-bold tracking-tight">
        Perfil completo <span className="text-xl font-extrabold tabular-nums">{percent}%</span>
      </p>
      <span className="mt-2.5 block h-2 overflow-hidden rounded-full bg-brand-soft">
        <span className="block h-full rounded-full bg-brand" style={{ width: `${percent}%` }} />
      </span>
      {children && <div className="mt-2.5 text-sm text-muted">{children}</div>}
    </Card>
  );
}

// A form or tool that opens in place.
export function Fold({
  icon: Icon,
  title,
  hint,
  open,
  className,
  children,
}: {
  icon: Icon;
  title: string;
  hint?: string;
  open?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <details open={open} className={cn("group/fold rounded-xl border border-border bg-surface shadow-xs open:border-border-strong", className)}>
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-xl p-4 hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand text-brand-foreground">
          <Icon className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold tracking-tight">{title}</span>
          {hint && <span className="block text-sm text-muted">{hint}</span>}
        </span>
        <ChevronDown className="size-5 shrink-0 text-muted transition-transform group-open/fold:rotate-180" />
      </summary>
      <div className="border-t border-border p-5">{children}</div>
    </details>
  );
}

// Filters and periods: one look for every row of choices.
export function pillClass(active: boolean): string {
  return cn(
    "rounded-lg px-3 py-1.5 text-sm font-semibold whitespace-nowrap transition-colors",
    active ? "bg-brand text-brand-foreground" : "bg-surface text-muted ring-1 ring-border ring-inset hover:text-foreground hover:ring-border-strong"
  );
}
