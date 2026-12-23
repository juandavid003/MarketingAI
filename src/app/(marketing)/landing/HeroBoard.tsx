"use client";

import { useEffect, useState } from "react";
import { CalendarDays, ChartColumnIncreasing, Check, Clapperboard, Play, Send } from "lucide-react";
import { LogoMark } from "@/components/Logo";
import { NetworkIcon, type Network } from "@/components/NetworkIcon";
import { Tabs, panelProps, useReducedMotion } from "./ui";

type Task = "plan" | "videos" | "redes" | "reporte";
const TASKS = [
  { id: "plan" as const, label: "Plan", icon: CalendarDays },
  { id: "videos" as const, label: "Videos", icon: Clapperboard },
  { id: "redes" as const, label: "Redes", icon: Send },
  { id: "reporte" as const, label: "Reporte", icon: ChartColumnIncreasing },
];

// The product at a glance, in the hero. It shows its four parts once on its
// own (under 5 s) and then waits for the visitor's clicks.
export function HeroBoard() {
  const reduced = useReducedMotion();
  const [at, setAt] = useState(0);
  const [touched, setTouched] = useState(false);
  const [turns, setTurns] = useState(0);
  const task = TASKS[at].id;

  useEffect(() => {
    if (touched || reduced || turns >= TASKS.length) return;
    const t = setTimeout(() => {
      setTurns((n) => n + 1);
      setAt((i) => (i + 1) % TASKS.length);
    }, 1200);
    return () => clearTimeout(t);
  }, [touched, reduced, turns]);

  return (
    <div className="relative mx-auto w-full max-w-md lg:max-w-none">
      <div className="relative z-10 rounded-3xl border border-border bg-surface p-5 shadow-lg sm:p-6">
        <div className="flex items-center gap-3">
          <LogoMark className="size-9" />
          <div className="flex-1">
            <p className="font-bold">Tu semana de marketing</p>
            <p className="text-sm text-muted">Pizzería Don Leo</p>
          </div>
        </div>
        <Tabs<Task>
          base="hero"
          label="Partes del sistema"
          items={TASKS}
          value={task}
          onChange={(id) => {
            setTouched(true);
            setAt(TASKS.findIndex((t) => t.id === id));
          }}
          className="mt-5 grid grid-cols-4 gap-1 rounded-2xl bg-background p-1"
          tabClassName={(on) =>
            `press flex flex-col items-center gap-1 rounded-xl py-2.5 text-xs font-semibold sm:text-sm ${on ? "bg-surface text-brand shadow-sm" : "text-muted hover:text-foreground"}`
          }
        />
        <div {...panelProps("hero", task)} className="mt-4 h-56 rounded-2xl">
          <div key={task} className="h-full">
            {task === "plan" && <Plan />}
            {task === "videos" && <Videos />}
            {task === "redes" && <Networks />}
            {task === "reporte" && <Report />}
          </div>
        </div>
      </div>

      <Chip className="-top-7 right-6" drift="-50px">
        <NetworkIcon network="tiktok" className="size-7" /> Publicado
      </Chip>
      <Chip className="-bottom-6 -left-6" drift="-90px">
        <NetworkIcon network="whatsapp" className="size-7" /> Nueva consulta
      </Chip>
    </div>
  );
}

function Chip({ className, drift, children }: { className: string; drift: string; children: React.ReactNode }) {
  return (
    <div
      className={`drift absolute z-20 hidden items-center gap-2 rounded-2xl border border-border bg-surface px-3 py-2 text-sm font-semibold shadow-md lg:flex ${className}`}
      style={{ "--drift": drift } as React.CSSProperties}
      aria-hidden
    >
      {children}
    </div>
  );
}

const pop = (i: number) => ({ animationDelay: `${i * 80}ms` });

function Plan() {
  const pieces: Record<number, string> = { 0: "Reel", 2: "Post", 4: "2x1", 7: "Reel", 9: "Story", 11: "2x1" };
  return (
    <div className="grid h-full grid-cols-7 grid-rows-[auto_1fr_1fr] gap-1.5 text-center text-xs">
      {["L", "M", "M", "J", "V", "S", "D"].map((x, i) => (
        <span key={i} className="text-muted">
          {x}
        </span>
      ))}
      {Array.from({ length: 14 }, (_, i) => (
        <span key={i} className="flex items-end rounded-lg border border-border p-1">
          {pieces[i] && (
            <span className="animate-pop w-full rounded-md bg-brand py-2 text-[11px] font-bold text-brand-foreground" style={pop(i)}>
              {pieces[i]}
            </span>
          )}
        </span>
      ))}
    </div>
  );
}

function Videos() {
  const clips = [
    ["Masa 48 h", "from-orange-500 to-rose-600"],
    ["Al horno", "from-amber-500 to-orange-700"],
    ["Viernes 2x1", "from-zafiro to-crepusculo"],
  ];
  return (
    <div className="grid h-full grid-cols-3 gap-3">
      {clips.map(([t, g], i) => (
        <div key={t} className={`animate-pop relative rounded-2xl bg-gradient-to-br ${g}`} style={pop(i * 2)}>
          <Play className="absolute inset-0 m-auto size-8 fill-white text-white" aria-hidden />
          <span className="absolute inset-x-2 bottom-2 rounded-md bg-black/60 py-1 text-center text-xs font-bold text-white">{t}</span>
        </div>
      ))}
    </div>
  );
}

function Networks() {
  const rows: [Network, string][] = [
    ["instagram", "Vie 6:00 pm"],
    ["facebook", "Vie 6:00 pm"],
    ["tiktok", "Vie 7:30 pm"],
    ["youtube", "Sáb 11:00 am"],
  ];
  return (
    <ul className="grid h-full gap-2">
      {rows.map(([n, when], i) => (
        <li key={n} className="animate-pop flex items-center gap-3 rounded-xl border border-border px-3" style={pop(i)}>
          <NetworkIcon network={n} className="size-7" />
          <span className="flex-1 text-sm font-semibold">{when}</span>
          <Check className="size-5 text-emerald-600 dark:text-emerald-400" aria-label="Programado" />
        </li>
      ))}
    </ul>
  );
}

function Report() {
  const bars: [string, number][] = [
    ["2x1", 100],
    ["Masa", 64],
    ["Postres", 30],
    ["Navidad", 48],
  ];
  return (
    <div className="flex h-full flex-col">
      <p className="text-sm text-muted">Consultas por campaña</p>
      <div className="mt-2 flex min-h-0 flex-1 items-end gap-4">
        {bars.map(([t, h], i) => (
          <div key={t} className="flex h-full flex-1 flex-col justify-end gap-1.5 text-center text-xs font-semibold">
            <div className={`animate-grow-y rounded-t-lg ${i === 0 ? "bg-brand" : "bg-border-strong"}`} style={{ height: `${h * 0.82}%`, ...pop(i) }} />
            {t}
          </div>
        ))}
      </div>
    </div>
  );
}
