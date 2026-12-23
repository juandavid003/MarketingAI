"use client";

import { useEffect, useRef, useState } from "react";
import { Brain, CalendarDays, Clapperboard, Send, ChartColumnIncreasing, Play, Check, MessageCircle, MousePointerClick } from "lucide-react";
import { NetworkIcon, NETWORK_NAME, type Network } from "@/components/NetworkIcon";
import { useReducedMotion } from "./ui";

const STEPS = [
  { icon: Brain, title: "Aprende tu negocio", caption: "Le cuentas una vez qué vendes y a quién." },
  { icon: CalendarDays, title: "Planifica el mes", caption: "Campañas y piezas, con fecha y objetivo." },
  { icon: Clapperboard, title: "Produce el contenido", caption: "Guiones y videos listos para que los apruebes." },
  { icon: Send, title: "Publica en tus redes", caption: "Cada red a su hora y con su texto." },
  { icon: ChartColumnIncreasing, title: "Mide y mejora", caption: "Lo que trajo consultas se repite." },
] as const;

// How it works, driven by the scroll: the product's screen stays in place
// while the page advances through the five steps. A click on a step scrolls
// to it. On very short screens it doesn't stick, and the steps are buttons.
export function ScrollStory() {
  const track = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  const [step, setStep] = useState(0);
  const reduced = useReducedMotion();

  const room = () => (track.current ? track.current.offsetHeight - window.innerHeight : 0);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = track.current;
      if (!el || room() < 200) return;
      const p = Math.min(1, Math.max(0, -el.getBoundingClientRect().top / room()));
      setStep(Math.min(STEPS.length - 1, Math.floor(p * STEPS.length)));
      line.current?.style.setProperty("--p", String(p));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const go = (i: number) => {
    const el = track.current;
    if (!el || room() < 200) return setStep(i);
    const top = el.getBoundingClientRect().top + window.scrollY + ((i + 0.5) / STEPS.length) * room();
    window.scrollTo({ top, behavior: reduced ? "auto" : "smooth" });
  };

  return (
    <div ref={track} className="story-track">
      <div className="story-pin mx-auto grid max-w-6xl content-center gap-6 px-4 sm:px-6 lg:grid-cols-[340px_1fr] lg:items-center lg:gap-14">
        <ol className="relative flex justify-between lg:block lg:space-y-1 lg:pl-6" aria-label="Pasos">
          <span className="absolute inset-y-3 left-0 hidden w-0.5 bg-border-strong lg:block" aria-hidden>
            <span ref={line} className="story-line block h-full w-full bg-brand" />
          </span>
          {STEPS.map((s, i) => {
            const on = i === step;
            return (
              <li key={s.title}>
                <button
                  type="button"
                  onClick={() => go(i)}
                  aria-current={on ? "step" : undefined}
                  aria-label={s.title}
                  className={`press group rounded-xl text-left lg:w-full lg:py-3 ${on ? "text-foreground" : "text-muted hover:text-foreground"}`}
                >
                  <span className={`press grid size-12 place-items-center rounded-xl lg:hidden ${on ? "bg-brand text-brand-foreground" : "border border-border bg-surface"}`}>
                    <s.icon className="size-5" aria-hidden />
                  </span>
                  <span className={`hidden text-2xl font-extrabold tracking-tight transition-opacity duration-300 lg:block ${on ? "" : "opacity-70 group-hover:opacity-100"}`}>{s.title}</span>
                  <span className={`story-caption hidden lg:grid ${on ? "is-on" : ""}`}>
                    <span className="overflow-hidden text-base text-muted">
                      <span className="block pt-1">{s.caption}</span>
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        <p className="min-h-14 text-center lg:hidden" aria-live="polite">
          <strong className="block text-xl font-extrabold tracking-tight">{STEPS[step].title}</strong>
          <span className="text-muted">{STEPS[step].caption}</span>
        </p>
        <div className="h-[min(410px,calc(100svh-290px))] min-h-[290px] overflow-hidden rounded-2xl bg-noche p-5 text-white shadow-lg sm:p-8 lg:h-[min(540px,calc(100svh-150px))]">
          <div key={step} className="h-full overflow-hidden">
            {step === 0 && <SceneProfile />}
            {step === 1 && <SceneCalendar />}
            {step === 2 && <SceneProduce />}
            {step === 3 && <ScenePublish />}
            {step === 4 && <SceneResults />}
          </div>
        </div>
      </div>
    </div>
  );
}

// The scenes were timed for a slow autoplay; scrolling needs them quicker.
const d = (ms: number) => ({ animationDelay: `${Math.round(ms * 0.35)}ms` });

function SceneProfile() {
  const fields = [
    ["Qué vendes", "Pizza familiar, combo 2x1 de viernes, postres"],
    ["A quién", "Familias y oficinas a 3 km, pedidos por WhatsApp"],
    ["Qué te hace distinto", "Masa madre con 48 horas de reposo"],
    ["Tono de marca", "Cercano, con humor, nada de tecnicismos"],
  ];
  return (
    <div className="grid h-full gap-6 sm:grid-cols-[1.2fr_1fr]">
      <div className="flex flex-col justify-center gap-3">
        <p className="animate-pop text-sm font-semibold text-brisa">Perfil de marca</p>
        {fields.map(([label, value], i) => (
          <div key={label} className="animate-pop rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 max-sm:last:hidden" style={d(250 + i * 450)}>
            <p className="text-xs text-white/70">{label}</p>
            <p className="text-sm font-medium">{value}</p>
          </div>
        ))}
      </div>
      <div className="hidden flex-col justify-center gap-3 sm:flex">
        <div className="animate-pop rounded-2xl border border-brisa/30 bg-zafiro/10 p-4" style={d(2200)}>
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Brain className="size-4 text-brisa" /> Memoria del negocio
          </p>
          <ul className="mt-3 space-y-2 text-xs text-white/75">
            {["Producto estrella: combo 2x1", "Mejor día: viernes 6 pm", "Mensaje que más funciona: la masa de 48 h"].map((t, i) => (
              <li key={t} className="animate-pop flex items-center gap-2" style={d(2600 + i * 400)}>
                <Check className="size-3.5 text-emerald-400" /> {t}
              </li>
            ))}
          </ul>
        </div>
        <p className="animate-pop text-center text-xs text-white/50" style={d(4000)}>
          Cada campaña nueva parte de aquí, no de cero.
        </p>
      </div>
    </div>
  );
}

const POSTS: Record<number, { label: string; tone: string }> = {
  1: { label: "Reel", tone: "bg-zafiro" },
  3: { label: "Post", tone: "bg-sky-500" },
  4: { label: "2x1", tone: "bg-brisa text-noche" },
  8: { label: "Reel", tone: "bg-zafiro" },
  10: { label: "Story", tone: "bg-amber-500" },
  11: { label: "2x1", tone: "bg-brisa text-noche" },
  15: { label: "Reel", tone: "bg-zafiro" },
  17: { label: "Post", tone: "bg-sky-500" },
  18: { label: "2x1", tone: "bg-brisa text-noche" },
  22: { label: "Reel", tone: "bg-zafiro" },
  24: { label: "Story", tone: "bg-amber-500" },
  25: { label: "Navidad", tone: "bg-emerald-500" },
};

function SceneCalendar() {
  return (
    <div className="flex h-full flex-col">
      <div className="animate-pop flex flex-wrap items-center justify-between gap-2">
        <p className="text-lg font-semibold">Diciembre</p>
        <div className="flex gap-2 text-[11px]">
          <span className="rounded-full bg-white/10 px-2.5 py-1">4 campañas</span>
          <span className="rounded-full bg-emerald-500/20 px-2.5 py-1 text-emerald-300">Plan listo</span>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1.5 text-[10px] text-white/40">
        {["L", "M", "M", "J", "V", "S", "D"].map((x, i) => (
          <span key={i} className="text-center">{x}</span>
        ))}
      </div>
      <div className="mt-1 grid flex-1 grid-cols-7 gap-1.5">
        {Array.from({ length: 28 }, (_, i) => {
          const post = POSTS[i];
          return (
            <div key={i} className="relative rounded-md border border-white/5 bg-white/[0.03] p-1">
              <span className="text-[9px] text-white/30">{i + 1}</span>
              {post && (
                <span
                  className={`animate-pop absolute inset-x-1 bottom-1 truncate rounded px-1 py-0.5 text-center text-[10px] font-semibold max-sm:h-2.5 max-sm:text-[0px] ${post.tone}`}
                  style={d(300 + Object.keys(POSTS).indexOf(String(i)) * 280)}
                >
                  {post.label}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SceneProduce() {
  const scenes = [
    { t: "Gancho", s: "“¿Sabías que nuestra masa reposa 48 horas?”", g: "from-orange-500 to-rose-600" },
    { t: "Escena 2", s: "Manos estirando la masa, harina en el aire", g: "from-amber-500 to-orange-700" },
    { t: "Cierre", s: "“Viernes 2x1. Pide por WhatsApp”", g: "from-zafiro to-crepusculo" },
  ];
  return (
    <div className="grid h-full gap-5 sm:grid-cols-[1fr_1.3fr]">
      <div className="animate-pop space-y-2 rounded-2xl border border-white/10 bg-white/5 p-4 text-xs">
        <p className="flex items-center gap-2 text-sm font-semibold">
          Guion · Reel 15 s
        </p>
        {scenes.map((x, i) => (
          <div key={x.t} className="animate-pop rounded-lg bg-black/30 p-2.5" style={d(300 + i * 400)}>
            <p className="text-[10px] text-brisa uppercase">{x.t}</p>
            <p className="text-white/85">{x.s}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-3">
        <div className="grid flex-1 grid-cols-3 gap-2.5 max-sm:hidden">
          {scenes.map((x, i) => (
            <div key={x.t} className={`animate-pop relative overflow-hidden rounded-xl bg-gradient-to-br ${x.g}`} style={d(1200 + i * 500)}>
              <div className="shimmer absolute inset-0 opacity-40" />
              <span className="absolute top-2 left-2 rounded bg-black/40 px-1.5 py-0.5 text-[10px]">{x.t}</span>
              <span className="animate-pop absolute right-2 bottom-2 grid size-6 place-items-center rounded-full bg-emerald-500" style={d(2600 + i * 500)}>
                <Check className="size-3.5" />
              </span>
            </div>
          ))}
        </div>
        <div className="animate-pop rounded-xl border border-white/10 bg-white/5 p-3" style={d(800)}>
          <div className="flex justify-between text-[11px] text-white/60">
            <span>Generando escenas y armando el video</span>
            <span>Video listo para revisar</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="animate-grow-x h-full bg-gradient-to-r from-brisa to-brisa" style={{ animationDuration: "1600ms", ...d(900) }} />
          </div>
        </div>
      </div>
    </div>
  );
}

function ScenePublish() {
  const targets: { n: Network; when: string }[] = [
    { n: "instagram", when: "Vie 6:00 pm" },
    { n: "facebook", when: "Vie 6:00 pm" },
    { n: "tiktok", when: "Vie 7:30 pm" },
    { n: "youtube", when: "Sáb 11:00 am" },
  ];
  return (
    <div className="flex h-full items-start justify-center sm:items-center gap-6 sm:gap-10">
      <div className="animate-pop relative hidden h-[300px] w-[160px] lg:h-[400px] lg:w-[215px] shrink-0 overflow-hidden rounded-[28px] border-4 border-white/15 bg-gradient-to-br from-orange-500 via-rose-600 to-crepusculo sm:block">
        <div className="absolute inset-x-0 top-0 mx-auto mt-1.5 h-4 w-16 rounded-full bg-black/60" />
        <div className="absolute inset-x-3 bottom-4 space-y-1 text-[10px]">
          <p className="font-bold">@pizzeriadonleo</p>
          <p className="text-white/85">48 horas de reposo para la masa más rica 🍕 Viernes 2x1</p>
          <p className="text-white/70">#pizza #2x1</p>
        </div>
        <Play className="absolute inset-0 m-auto size-10 fill-white/80 text-white/80" />
      </div>
      <div className="w-full max-w-sm space-y-2.5">
        <p className="animate-pop text-sm font-semibold text-brisa">Programado en 4 redes</p>
        {targets.map((t, i) => (
          <div key={t.n} className="animate-pop flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5" style={d(400 + i * 550)}>
            <NetworkIcon network={t.n} className="size-8" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{NETWORK_NAME[t.n]}</p>
              <p className="text-[11px] text-white/50"><span className="max-sm:hidden">Texto y formato adaptados · </span>{t.when}</p>
            </div>
            <span className="animate-pop grid size-6 place-items-center rounded-full bg-emerald-500" style={d(900 + i * 550)}>
              <Check className="size-3.5" />
            </span>
          </div>
        ))}
        <p className="animate-pop flex items-center gap-2 text-xs text-white/60" style={d(3200)}>
          <NetworkIcon network="whatsapp" className="size-5" /> Cada publicación lleva un enlace medible a tu WhatsApp
        </p>
      </div>
    </div>
  );
}

function SceneResults() {
  const rows = [
    { name: "2x1 de viernes", clicks: 92, leads: 100 },
    { name: "Masa de 48 h", clicks: 70, leads: 64 },
    { name: "Postres", clicks: 44, leads: 30 },
    { name: "Navidad", clicks: 58, leads: 46 },
  ];
  return (
    <div className="grid h-full gap-5 sm:grid-cols-[1.3fr_1fr]">
      <div className="animate-pop rounded-2xl border border-white/10 bg-white/5 p-4">
        <div className="flex items-center justify-between text-xs">
          <p className="font-semibold">Campañas del mes</p>
          <div className="flex gap-3 text-white/60">
            <span className="flex items-center gap-1"><MousePointerClick className="size-3 text-sky-300" /> Clics</span>
            <span className="flex items-center gap-1"><MessageCircle className="size-3 text-emerald-300" /> Consultas</span>
          </div>
        </div>
        <div className="mt-4 flex h-[170px] items-end lg:h-[calc(100%-2.5rem)] justify-around gap-3">
          {rows.map((r, i) => (
            <div key={r.name} className="flex h-full flex-1 flex-col items-center justify-end">
              <div className="flex h-full w-full items-end justify-center gap-1">
                <div className="animate-grow-y w-1/3 rounded-t bg-sky-400/80" style={{ height: `${r.clicks}%`, ...d(300 + i * 200) }} />
                <div className="animate-grow-y w-1/3 rounded-t bg-emerald-400" style={{ height: `${r.leads}%`, ...d(450 + i * 200) }} />
              </div>
              <p className="mt-2 truncate text-center text-[10px] text-white/60">{r.name}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-col justify-center gap-3">
        <div className="animate-pop rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4" style={d(1800)}>
          <p className="text-[11px] font-semibold tracking-wider text-emerald-300 uppercase">Recomendación</p>
          <p className="mt-1.5 text-sm">Repite el 2x1 del viernes: fue la campaña con más consultas. Prueba una versión con testimonio.</p>
        </div>
        <div className="animate-pop rounded-2xl border border-white/10 bg-white/5 p-4" style={d(2600)}>
          <p className="text-[11px] font-semibold tracking-wider text-brisa uppercase">Plan de enero</p>
          <p className="mt-1.5 text-sm text-white/80">Ya incluye lo aprendido este mes.</p>
        </div>
      </div>
    </div>
  );
}
