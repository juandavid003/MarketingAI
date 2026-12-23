"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Coins, ChevronDown, ArrowRight, Plus } from "lucide-react";
import { usageSnapshot, type UsageSnapshot } from "@/app/(app)/business/[id]/usage-actions";
import { formatUsd } from "@/lib/aiUsage";
import { formatCredits, reelsFor } from "@/lib/plan";

const REFRESH_MS = 20_000;

// The credits always in sight while creating: a compact pill in the header
// with what's left, that opens the detail. Refreshes on every navigation and
// every few seconds while the tab is visible.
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
      if (next && last.current != null && next.monthUsd > last.current + 0.0001) {
        setBump(true);
        setTimeout(() => setBump(false), 1600);
      }
      last.current = next?.monthUsd ?? null;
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
  const { metered } = data;
  const empty = metered && data.leftUsd < 0.01;
  const low = metered && !empty && data.leftUsd < 5;
  const planPct = data.planTotalUsd > 0 ? Math.min(100, (data.planLeftUsd / data.planTotalUsd) * 100) : null;
  const money = metered ? formatCredits : formatUsd;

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
        <span className="tabular-nums">{metered ? formatCredits(data.leftUsd) : formatUsd(data.monthUsd)}</span>
        <span className="hidden text-muted sm:inline">{metered ? "créditos" : "IA este mes"}</span>
        {(low || empty) && (
          <span className={`size-1.5 rounded-full ${empty ? "bg-red-500" : "bg-amber-500"}`} aria-label={empty ? "Sin créditos" : "Pocos créditos"} />
        )}
        <ChevronDown className={`size-3.5 text-faint transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute right-0 z-30 mt-2 w-[min(92vw,340px)] overflow-hidden rounded-xl border border-border bg-surface shadow-lg">
          <div className="border-b border-border bg-surface-2 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-faint">{metered ? "Créditos disponibles" : "IA este mes"}</p>
            <p className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight tabular-nums">{metered ? formatCredits(data.leftUsd) : formatUsd(data.monthUsd)}</span>
              {metered && <span className="text-xs text-muted">≈ {reelsFor(data.leftUsd)} videos de 30 s</span>}
            </p>
            {planPct != null && metered && (
              <div className="mt-3">
                <div className="h-1.5 overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/10">
                  <div className="brand-gradient h-full rounded-full" style={{ width: `${planPct}%` }} />
                </div>
                <p className="mt-1.5 text-[11px] text-faint">
                  Del plan: {formatCredits(data.planLeftUsd)} de {formatCredits(data.planTotalUsd)}
                  {data.renewsAt &&
                    ` · hasta el ${new Date(data.renewsAt).toLocaleDateString("es", { day: "numeric", month: "short" })}`}
                </p>
              </div>
            )}
            {metered && data.extraUsd >= 0.01 && (
              <p className="mt-1 text-[11px] text-faint">Extra: {formatCredits(data.extraUsd)} · no vencen</p>
            )}
          </div>
          {data.recent.length > 0 && (
            <div className="px-4 py-3">
              <p className="text-xs font-semibold text-faint">Últimos usos</p>
              <ul className="mt-2 space-y-1.5">
                {data.recent.map((r, i) => (
                  <li key={i} className="flex items-center gap-2 text-xs">
                    <span className="min-w-0 flex-1 truncate">{r.label}</span>
                    <span className="text-faint">{ago(r.at)}</span>
                    <span className="w-16 text-right font-semibold tabular-nums">{money(r.usd)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <Link
            href={metered ? `/business/${businessId}/billing#creditos` : `/business/${businessId}/settings`}
            onClick={() => setOpen(false)}
            className="flex items-center justify-between border-t border-border px-4 py-2.5 text-xs font-semibold text-brand hover:bg-brand-soft"
          >
            {metered ? "Recargar créditos" : "Ver detalle"}
            {metered ? <Plus className="size-3.5" /> : <ArrowRight className="size-3.5" />}
          </Link>
        </div>
      )}
    </div>
  );
}

function ago(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "ahora";
  if (s < 3600) return `hace ${Math.round(s / 60)} min`;
  if (s < 86_400) return `hace ${Math.round(s / 3600)} h`;
  return `hace ${Math.round(s / 86_400)} d`;
}
