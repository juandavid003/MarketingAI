"use client";

import { useEffect, useState } from "react";
import { CalendarDays, ChartColumnIncreasing, Clapperboard, Send } from "lucide-react";
import { NetworkIcon } from "@/components/NetworkIcon";
import { AppWindow } from "./AppWindow";
import { CalendarScreen, PublishingScreen, ResultsScreen, VideosScreen } from "./sample";
import { Tabs, panelProps, useReducedMotion } from "./ui";

type Task = "plan" | "videos" | "redes" | "reporte";
const TASKS = [
  { id: "plan" as const, module: "distribute", tab: "calendar", says: "El calendario del mes, con cada publicación en su día y su red.", label: "Plan", icon: CalendarDays },
  { id: "videos" as const, module: "create", tab: "videos", says: "Los videos listos y los guiones de cada uno.", label: "Videos", icon: Clapperboard },
  { id: "redes" as const, module: "distribute", tab: "publishing", says: "Las publicaciones programadas en cuatro redes.", label: "Redes", icon: Send },
  { id: "reporte" as const, module: "learn", tab: "results", says: "Los clics, las consultas y los clientes que trajo cada campaña.", label: "Reporte", icon: ChartColumnIncreasing },
];

// The app at a glance, in the hero. It shows its four parts once on its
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
      <Tabs<Task>
        base="hero"
        label="Partes del sistema"
        items={TASKS}
        value={task}
        onChange={(id) => {
          setTouched(true);
          setAt(TASKS.findIndex((t) => t.id === id));
        }}
        className="relative z-10 mx-auto mb-4 grid max-w-md grid-cols-4 gap-1 rounded-2xl border border-border bg-surface p-1 shadow-sm"
        tabClassName={(on) =>
          `press flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold sm:text-sm ${on ? "bg-brand text-brand-foreground" : "text-muted hover:text-foreground"}`
        }
      />
      <div {...panelProps("hero", task)} className="relative z-10 rounded-2xl">
        <p className="sr-only">{TASKS[at].says}</p>
        <AppWindow module={TASKS[at].module} tab={TASKS[at].tab} width={680} menu={false} className="h-[340px] sm:h-[430px]">
          <div key={task} className="animate-pop h-full">
            {task === "plan" && <CalendarScreen weeks={4} />}
            {task === "videos" && <VideosScreen />}
            {task === "redes" && <PublishingScreen />}
            {task === "reporte" && <ResultsScreen short />}
          </div>
        </AppWindow>
        <p className="mt-3 text-center text-sm text-muted">Así se ve por dentro, con un negocio de ejemplo</p>
      </div>

      <Chip className="right-[-1.5rem] bottom-20" drift="-50px">
        <NetworkIcon network="tiktok" className="size-7" /> Publicado
      </Chip>
      <Chip className="bottom-4 -left-8" drift="-90px">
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
