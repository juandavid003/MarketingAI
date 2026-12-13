"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Coins, ChevronDown, Sparkles, Clapperboard, ArrowRight } from "lucide-react";
import { usageSnapshot, type UsageSnapshot } from "@/app/(app)/business/[id]/usage-actions";
import { formatUsd } from "@/lib/aiUsage";

const REFRESH_MS = 20_000;

// The AI spend always in sight while creating: a compact pill in the header
// (this month, both accounts) that opens the summary — each account against
// its cap, the projection and the last things that cost money. Refreshes on
// every navigation and every few seconds while the tab is visible.
export function UsageMeter({ businessId }: { businessId: string }) {
  const pathname = usePathname();
  const [data, setData] = useState<UsageSnapshot | null>(null);
  const [open, setOpen] = useState(false);
  const [bump, setBump] = useState(false);
  const last = useRef<number | null>(null);
  const box = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    try {
      const next = await usageSnapshot(businessId);
      if (next && last.current != null && next.totalUsd > last.current + 0.0001) {
        setBump(true);
        setTimeout(() => setBump(false), 1600);
      }
      last.current = next?.totalUsd ?? null;
      setData(next);
    } catch {
      // A failed refresh keeps the last numbers.
    }
  }, [businessId]);

  useEffect(() => {
    last.current = null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount/navigation
    void refresh();
  }, [refresh, pathname]);

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const id = setInterval(tick, REFRESH_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [refresh]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  if (!data) return null;
  const worst = Math.max(pct(data.claude.usd, data.claude.cap) ?? 0, pct(data.higgsfield.usd, data.higgsfield.cap) ?? 0);

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`flex items-center gap-2 rounded-full border bg-surface py-1 pl-1.5 pr-2.5 text-xs font-semibold shadow-xs transition-all hover:border-border-strong ${
          bump ? "border-brand ring-4 ring-brand/15" : "border-border"
        }`}
      >
        <span className="grid size-5 place-items-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300">
          <Coins className="size-3" />
        </span>
        <span className="hidden text-muted sm:inline">IA este mes</span>
        <span className="tabular-nums">{formatUsd(data.totalUsd)}</span>
        <span className="hidden items-center gap-1.5 border-l border-border pl-2 font-medium text-muted lg:flex">
          <Dot tone="claude" /> {formatUsd(data.claude.usd)}
          <Dot tone="higgsfield" /> {formatUsd(data.higgsfield.usd)}
        </span>
        {worst >= 70 && (
          <span className={`size-1.5 rounded-full ${worst >= 90 ? "bg-red-500" : "bg-amber-500"}`} aria-label="Cerca del tope" />
        )}
        <ChevronDown className={`size-3.5 text-faint transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute right-0 z-30 mt-2 w-[min(92vw,360px)] overflow-hidden rounded-xl border border-border bg-surface shadow-lg">
          <div className="border-b border-border bg-surface-2 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-faint">Consumo de IA · {data.monthLabel}</p>
            <p className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight tabular-nums">{formatUsd(data.totalUsd)}</span>
              <span className="text-xs text-muted">
                hoy {formatUsd(data.todayUsd)} · proyección {formatUsd(data.projectedUsd)}
              </span>
            </p>
          </div>
          <div className="space-y-3 px-4 py-3">
            <Account icon={Sparkles} name="Claude" detail={data.claude} />
            <Account icon={Clapperboard} name="Higgsfield" detail={data.higgsfield} />
          </div>
          {data.recent.length > 0 && (
            <div className="border-t border-border px-4 py-3">
              <p className="text-xs font-semibold text-faint">Últimos consumos</p>
              <ul className="mt-2 space-y-1.5">
                {data.recent.map((r, i) => (
                  <li key={i} className="flex items-center gap-2 text-xs">
                    <Dot tone={r.provider} />
                    <span className="min-w-0 flex-1 truncate">
                      {r.label} <span className="text-faint">· {r.model}</span>
                    </span>
                    <span className="text-faint">{ago(r.at)}</span>
                    <span className="w-16 text-right font-semibold tabular-nums">{formatUsd(r.usd)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <Link
            href={`/business/${businessId}/settings`}
            onClick={() => setOpen(false)}
            className="flex items-center justify-between border-t border-border px-4 py-2.5 text-xs font-semibold text-brand hover:bg-brand-soft"
          >
            Ver detalle, modelos y topes <ArrowRight className="size-3.5" />
          </Link>
        </div>
      )}
    </div>
  );
}

function Account({
  icon: Icon,
  name,
  detail,
}: {
  icon: React.ComponentType<{ className?: string }>;
  name: string;
  detail: UsageSnapshot["claude"];
}) {
  const p = pct(detail.usd, detail.cap);
  return (
    <div>
      <div className="flex items-center gap-2 text-sm">
        <Icon className="size-4 text-brand" />
        <span className="font-semibold">{name}</span>
        <span className="truncate text-xs text-faint">{detail.connected ? detail.model : "sin conectar"}</span>
        <span className="ml-auto font-semibold tabular-nums">{formatUsd(detail.usd)}</span>
      </div>
      {p != null ? (
        <div className="mt-1.5">
          <div className="h-1.5 overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/10">
            <div
              className={`h-full rounded-full ${p >= 90 ? "bg-red-500" : p >= 70 ? "bg-amber-500" : "brand-gradient"}`}
              style={{ width: `${Math.max(2, p)}%` }}
            />
          </div>
          <p className="mt-1 text-[11px] text-faint">
            {Math.round(p)}% del tope de {formatUsd(detail.cap!)}
          </p>
        </div>
      ) : (
        <p className="mt-0.5 text-[11px] text-faint">Sin tope mensual</p>
      )}
    </div>
  );
}

function Dot({ tone }: { tone: "claude" | "higgsfield" }) {
  return <span className={`inline-block size-1.5 shrink-0 rounded-full ${tone === "claude" ? "bg-brand" : "bg-fuchsia-500"}`} />;
}

function pct(usd: number, cap: number | null): number | null {
  return cap && cap > 0 ? Math.min(100, (usd / cap) * 100) : null;
}

function ago(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "ahora";
  if (s < 3600) return `hace ${Math.round(s / 60)} min`;
  if (s < 86_400) return `hace ${Math.round(s / 3600)} h`;
  return `hace ${Math.round(s / 86_400)} d`;
}
