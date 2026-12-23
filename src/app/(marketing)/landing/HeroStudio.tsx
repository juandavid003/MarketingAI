"use client";

import { useState } from "react";
import { CalendarClock, MessageCircle, MoveHorizontal } from "lucide-react";
import { GOALS, previewFor, type Goal } from "@/lib/landing";
import { NetworkIcon, NETWORK_NAME } from "@/components/NetworkIcon";
import { Choice } from "./ui";
import { TypeReel } from "./TypeReel";

const IDEAS = ["hamburguesas", "corte y barba", "vestidos de verano", "limpieza dental"];
const NETWORKS = ["instagram", "facebook", "tiktok", "youtube"] as const;

// The hero's demo: write what you sell, pick a goal and drag the divider
// between the post you'd improvise and the piece the system prepares.
// Everything is computed here (lib/landing.ts): no AI is called.
export function HeroStudio() {
  const [product, setProduct] = useState("hamburguesas");
  const [goal, setGoal] = useState<Goal>("vender");
  const [today, setToday] = useState(0); // % of the frame showing "today"
  const [take, setTake] = useState(0); // replays the wipe
  const [scene, setScene] = useState(0);
  const p = previewFor(product, goal);

  const change = (next: () => void) => {
    next();
    setToday(0);
    setScene(0);
    setTake((n) => n + 1);
  };

  return (
    <div className="grid overflow-hidden rounded-2xl border-2 border-foreground bg-surface shadow-lg md:grid-cols-[1fr_300px]">
      <div className="flex flex-col gap-6 p-5 sm:p-7">
        <div>
          <label htmlFor="hero-product" className="text-sm font-semibold">
            ¿Qué vendes?
          </label>
          <input
            id="hero-product"
            value={product}
            maxLength={40}
            autoComplete="off"
            onChange={(e) => setProduct(e.target.value)}
            placeholder="Escribe tu producto"
            className="display mt-1 w-full border-b-2 border-border-strong bg-transparent pb-1 text-2xl outline-none transition-colors placeholder:text-faint hover:border-foreground focus:border-brand sm:text-3xl"
          />
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {IDEAS.map((i) => (
              <button
                key={i}
                type="button"
                onClick={() => change(() => setProduct(i))}
                className="press py-1 font-medium text-brand underline decoration-border-strong underline-offset-4 hover:decoration-current"
              >
                {i}
              </button>
            ))}
          </div>
        </div>

        <Choice label="¿Qué quieres lograr?" options={GOALS} value={goal} onChange={(g) => change(() => setGoal(g))} />

        <div>
          <p className="mb-1 text-sm font-semibold">El guion, escena por escena</p>
          <ol>
            {p.scenes.map((s, i) => (
              <li key={i} className="border-b border-border last:border-b-0">
                <button
                  type="button"
                  aria-current={i === scene ? "step" : undefined}
                  onClick={() => {
                    setToday(0);
                    setScene(i);
                  }}
                  className={`press flex w-full items-baseline gap-4 py-2.5 text-left font-semibold ${i === scene ? "translate-x-1 text-foreground" : "text-muted hover:translate-x-1 hover:text-foreground"}`}
                >
                  <span className="w-10 shrink-0 text-sm font-medium tabular-nums">0:0{i * 2}</span>
                  <span className="min-w-0 break-words">{s}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>

        <dl className="mt-auto grid gap-3 border-t border-border pt-5 text-sm">
          <div className="flex items-center gap-3">
            <CalendarClock className="size-5 shrink-0 text-brand" aria-hidden />
            <dt className="sr-only">Cuándo sale</dt>
            <dd className="font-semibold">{p.when}</dd>
            <dd className="ml-auto flex gap-1.5">
              {NETWORKS.map((n) => (
                <span key={n} title={NETWORK_NAME[n]}>
                  <NetworkIcon network={n} className="size-6" />
                </span>
              ))}
            </dd>
          </div>
          <div className="flex items-center gap-3">
            <MessageCircle className="size-5 shrink-0 text-brand" aria-hidden />
            <dt className="sr-only">A dónde lleva</dt>
            <dd className="font-semibold">{p.action}</dd>
            <dd className="ml-auto text-muted">con enlace medible</dd>
          </div>
        </dl>
      </div>

      <div className="border-t-2 border-foreground md:border-t-0 md:border-l-2">
        <div className="relative">
          <TypeReel scenes={p.scenes} handle="@tunegocio" caption={p.caption} scene={scene} onScene={setScene} className="aspect-[4/5] w-full md:aspect-[9/16]" />
          {/* The improvised post, on top and clipped by the divider. */}
          <div
            key={take}
            className="wipe absolute inset-0 z-20 flex flex-col bg-[#d5dbe4] p-5 text-[#4b5563]"
            style={{ clipPath: `inset(0 ${100 - today}% 0 0)` }}
            aria-hidden={today === 0}
          >
            <p className="text-sm font-bold">Lo que publicarías hoy</p>
            <p className="m-auto text-center font-serif text-xl">{p.today}</p>
            <p className="text-xs">Sin gancho, sin fecha y sin saber si funcionó.</p>
          </div>
          {today > 0 && <div className="pointer-events-none absolute inset-y-0 z-20 w-0.5 bg-foreground" style={{ left: `${today}%` }} />}
        </div>
        <div className="border-t-2 border-foreground px-4 pt-3 pb-4">
          <div className="flex justify-between text-xs font-semibold">
            <span>Con MarketingAI</span>
            <MoveHorizontal className="size-4 text-brand" aria-hidden />
            <span>Hoy</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={today}
            onChange={(e) => setToday(Number(e.target.value))}
            aria-label="Comparar con lo que publicarías hoy"
            aria-valuetext={today < 50 ? "Se ve la pieza de MarketingAI" : "Se ve la publicación improvisada"}
            className="mai-range"
            style={{ "--fill": `${today}%` } as React.CSSProperties}
          />
        </div>
      </div>
    </div>
  );
}
