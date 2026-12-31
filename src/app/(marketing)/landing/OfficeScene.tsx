"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { FLOW } from "@/components/business/modules";
import office from "./office.json";
import { useReducedMotion } from "./ui";

// The first thing a visitor sees: the system as an agency's office, with the
// app's four steps as departments that pass a sample campaign to each other.
// The video and office.json (who speaks, when and where) are made together by
// scripts/office; the balloons are drawn here so the text stays sharp.

const STEP_OF: Record<string, string> = { ideas: "opportunities", crear: "create", publicar: "distribute", medir: "learn" };
// Which department has the work, and from what second.
const TURNS = [
  { at: 0, who: "ideas" },
  { at: 7.4, who: "crear" },
  { at: 23.4, who: "publicar" },
  { at: 27.7, who: "medir" },
  { at: 33.2, who: "ideas" },
];
const NAMES: Record<string, string> = {
  ...Object.fromEntries(Object.entries(STEP_OF).map(([who, key]) => [who, FLOW.find((m) => m.key === key)!.label])),
  tu: "Tú",
};

const turnAt = (t: number) => TURNS.reduce((found, turn, i) => (t >= turn.at ? i : found), 0);

export function OfficeScene() {
  const reduced = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const balloon = useRef<HTMLDivElement>(null);
  const stopped = useRef(false); // by the visitor
  const [playing, setPlaying] = useState(false);
  const [line, setLine] = useState(-1);
  const [turn, setTurn] = useState(0);

  // Plays only while it's on screen.
  useEffect(() => {
    const el = video.current;
    if (!el || reduced) return;
    el.muted = true;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) el.pause();
        else if (!stopped.current) el.play().catch(() => {});
      },
      { threshold: 0.25 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reduced]);

  // The balloon follows whoever speaks, without leaving the frame.
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const t = video.current?.currentTime ?? 0;
      const i = office.lines.findIndex((l) => t >= l.from && t < l.to);
      setLine(i);
      setTurn(turnAt(t));
      const el = balloon.current;
      if (el && box.current && i >= 0 && el.dataset.line === String(i)) {
        const { at, from } = office.lines[i];
        const k = Math.min(at.length - 1, (t - from) / 0.2);
        const a = at[Math.floor(k)];
        const b = at[Math.ceil(k)];
        const w = box.current.clientWidth;
        const h = box.current.clientHeight;
        const x = (a[0] + (b[0] - a[0]) * (k % 1)) * w;
        const y = (a[1] + (b[1] - a[1]) * (k % 1)) * h;
        const left = Math.min(w - el.offsetWidth - 10, Math.max(10, x - el.offsetWidth / 2));
        el.style.transform = `translate(${left}px, ${Math.max(10, y - el.offsetHeight - 10)}px)`;
        el.style.setProperty("--tail", `${Math.min(el.offsetWidth - 20, Math.max(20, x - left))}px`);
        el.style.visibility = "visible";
      }
      raf = requestAnimationFrame(tick);
    };
    if (playing) raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const toggle = () => {
    const el = video.current;
    if (!el) return;
    stopped.current = !el.paused;
    if (el.paused) el.play().catch(() => {});
    else el.pause();
  };
  const go = (who: string) => {
    const el = video.current;
    if (!el) return;
    stopped.current = false;
    el.currentTime = TURNS.find((x) => x.who === who)!.at;
    el.play().catch(() => {});
  };

  const said = line >= 0 ? office.lines[line] : null;
  return (
    <figure className="mx-auto w-full max-w-2xl lg:max-w-none">
      <div ref={box} className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-border-strong bg-[#dcebfb] shadow-lg">
        <video
          ref={video}
          src="/office/oficina.mp4"
          poster="/office/oficina.jpg"
          muted
          loop
          playsInline
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          className="size-full object-cover"
          aria-hidden
          tabIndex={-1}
        />
        {said && (
          <div ref={balloon} key={line} data-line={line} aria-hidden className="pointer-events-none invisible absolute top-0 left-0 w-max max-w-[min(17rem,64%)]">
            <div
              className={`animate-pop rounded-2xl px-3 py-2 text-[13px] leading-snug sm:px-3.5 sm:py-2.5 font-semibold shadow-md sm:text-base ${said.who === "tu" ? "bg-emerald-700 text-white" : "bg-white text-noche"}`}
            >
              <span className={`block text-xs font-extrabold ${said.who === "tu" ? "text-white/90" : "text-zafiro"}`}>{NAMES[said.who]}</span>
              {said.text}
              <span className={`absolute -bottom-1.5 left-[var(--tail)] size-3 -translate-x-1/2 rotate-45 ${said.who === "tu" ? "bg-emerald-700" : "bg-white"}`} />
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Pausar la animación" : "Reproducir la animación"}
          className="press absolute right-3 bottom-3 grid size-11 place-items-center rounded-full bg-noche/80 text-white hover:bg-noche"
        >
          {playing ? <Pause className="size-4 fill-current" aria-hidden /> : <Play className="size-4 translate-x-px fill-current" aria-hidden />}
        </button>
      </div>

      <div role="group" aria-label="Departamentos" className="mt-3 grid grid-cols-4 gap-1 rounded-2xl border border-border bg-surface p-1 shadow-sm">
        {Object.entries(STEP_OF).map(([who, key]) => {
          const { icon: Icon, label } = FLOW.find((m) => m.key === key)!;
          const on = TURNS[turn].who === who;
          return (
            <button
              key={who}
              type="button"
              onClick={() => go(who)}
              aria-current={on ? "step" : undefined}
              className={`press flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-xs font-semibold sm:flex-row sm:gap-2 sm:py-2.5 sm:text-sm ${on ? "bg-brand text-brand-foreground" : "text-muted hover:text-foreground"}`}
            >
              <Icon className="size-4 shrink-0 sm:size-5" aria-hidden /> {label}
            </button>
          );
        })}
      </div>
      <figcaption className="mt-3 text-center text-sm text-balance text-muted">
        Tu agencia digital trabajando en una campaña de ejemplo
        <span className="sr-only">. {office.lines.map((l) => `${NAMES[l.who]}: ${l.text}`).join(" ")}</span>
      </figcaption>
    </figure>
  );
}
