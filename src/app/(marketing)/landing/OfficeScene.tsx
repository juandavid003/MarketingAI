"use client";

import { useEffect, useRef, useState } from "react";
import { MessagesSquare, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { MODULE_GROUPS } from "@/components/business/modules";
import office from "./office.json";
import { useReducedMotion } from "./ui";

// The first thing a visitor sees: the system as an agency's office, with a
// department per module of the app (plus the coming replies) that pass a
// sample campaign to each other.
// The video and office.json (who speaks, when and where) are made together by
// scripts/office; the balloons are drawn here so the text stays sharp.

const MODULES = MODULE_GROUPS.flatMap((g) => g.modules);
const fromApp = (who: string, key: string) => {
  const mod = MODULES.find((m) => m.key === key)!;
  return { who, label: mod.label, icon: mod.icon, does: mod.tabs.map((t) => t.label), soon: false };
};
// In the order the work goes around; names and parts are the app's own.
const DEPARTMENTS = [
  fromApp("negocio", "business"),
  fromApp("ideas", "opportunities"),
  fromApp("crear", "create"),
  fromApp("publicar", "distribute"),
  { who: "responder", label: "Responder", icon: MessagesSquare, does: ["Comentarios", "Mensajes", "Reservas", "Seguimiento con permiso"], soon: true },
  fromApp("medir", "learn"),
];
// Which department has the work, and from what second.
const TURNS = [
  { at: 0, who: "negocio" },
  { at: 6, who: "ideas" },
  { at: 13.6, who: "crear" },
  { at: 27.6, who: "publicar" },
  { at: 34.6, who: "responder" },
  { at: 42.4, who: "medir" },
  { at: 49.8, who: "negocio" },
  { at: 55, who: "ideas" },
];
const NAMES: Record<string, string> = { ...Object.fromEntries(DEPARTMENTS.map((d) => [d.who, d.soon ? `${d.label} · Próximamente` : d.label])), tu: "Tú" };

const turnAt = (t: number) => TURNS.reduce((found, turn, i) => (t >= turn.at ? i : found), 0);

export function OfficeScene() {
  const reduced = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const balloon = useRef<HTMLDivElement>(null);
  const stopped = useRef(false); // by the visitor
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true); // browsers only start a video by themselves without sound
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
  const toggleSound = () => {
    const el = video.current;
    if (!el) return;
    el.volume = 0.6;
    el.muted = !muted;
    setMuted(!muted);
    if (muted) {
      stopped.current = false;
      el.play().catch(() => {});
    }
  };
  const go = (who: string) => {
    const el = video.current;
    if (!el) return;
    stopped.current = false;
    el.currentTime = TURNS.find((x) => x.who === who)!.at;
    el.play().catch(() => {});
  };

  const active = DEPARTMENTS.find((d) => d.who === TURNS[turn].who)!;
  const said = line >= 0 ? office.lines[line] : null;
  return (
    <figure className="w-full">
      <div ref={box} className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-border-strong bg-[#dcebfb] shadow-lg">
        <video
          ref={video}
          poster="/office/oficina.jpg"
          muted={muted}
          loop
          playsInline
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          className="size-full object-cover"
          aria-hidden
          tabIndex={-1}
        >
          <source src="/office/oficina-movil.mp4" type="video/mp4" media="(max-width: 640px)" />
          <source src="/office/oficina.mp4" type="video/mp4" />
        </video>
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
          onClick={toggleSound}
          aria-label={muted ? "Activar la música" : "Silenciar la música"}
          className="press absolute bottom-3 left-3 inline-flex h-11 items-center gap-2 rounded-full bg-noche/80 px-4 text-sm font-semibold text-white hover:bg-noche"
        >
          {muted ? <VolumeX className="size-4" aria-hidden /> : <Volume2 className="size-4" aria-hidden />} Música
        </button>
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Pausar la animación" : "Reproducir la animación"}
          className="press absolute right-3 bottom-3 grid size-11 place-items-center rounded-full bg-noche/80 text-white hover:bg-noche"
        >
          {playing ? <Pause className="size-4 fill-current" aria-hidden /> : <Play className="size-4 translate-x-px fill-current" aria-hidden />}
        </button>
      </div>

      <div role="group" aria-label="Departamentos" className="mt-2 grid grid-cols-6 rounded-2xl sm:mt-3 sm:gap-1 border border-border bg-surface p-1 shadow-sm">
        {DEPARTMENTS.map(({ who, label, icon: Icon, soon }) => {
          const on = active.who === who;
          return (
            <button
              key={who}
              type="button"
              onClick={() => go(who)}
              aria-current={on ? "step" : undefined}
              aria-label={soon ? `${label}, próximamente` : undefined}
              className={`press relative flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[9px] font-semibold min-[360px]:text-[10px] tracking-tight whitespace-nowrap sm:text-xs sm:tracking-normal ${on ? "bg-brand text-brand-foreground" : "text-muted hover:text-foreground"}`}
            >
              <Icon className="size-5 shrink-0" aria-hidden /> {label}
              {soon && <span className={`absolute top-1.5 right-1/2 size-2 translate-x-4 rounded-full ${on ? "bg-brand-foreground" : "bg-emerald-600"}`} aria-hidden />}
            </button>
          );
        })}
      </div>
      <p className="mt-3 flex min-h-14 flex-wrap content-start justify-center gap-1.5 text-xs font-semibold sm:min-h-7">
        {active.soon && <span className="rounded-md bg-emerald-700 px-2 py-1 text-white">Próximamente</span>}
        {active.does.map((d) => (
          <span key={d} className="rounded-md bg-brand-soft px-2 py-1 text-brand">
            {d}
          </span>
        ))}
      </p>
      <figcaption className="mt-1 text-center text-sm text-balance text-muted sm:mt-3">
        Tu agencia digital en una campaña de ejemplo
        <span className="sr-only">. {office.lines.map((l) => `${NAMES[l.who]}: ${l.text}`).join(" ")}</span>
      </figcaption>
    </figure>
  );
}
