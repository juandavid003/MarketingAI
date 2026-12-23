"use client";

import { useEffect, useRef, useState } from "react";
import { Brain, CalendarDays, Clapperboard, Send, ChartColumnIncreasing, Play, Pause, Check, Sparkles, MessageCircle, MousePointerClick } from "lucide-react";
import { useReducedMotion } from "./ui";
import { NetworkIcon, NETWORK_NAME, type Network } from "@/components/NetworkIcon";

// "Video" of the whole flow: an auto-playing, animated walkthrough of the
// product with chapters. Pure CSS/React — no video file to load.
const CHAPTERS = [
  { icon: Brain, title: "Aprende tu negocio", caption: "Le cuentas una vez qué vendes, a quién y qué te hace distinto. El sistema lo recuerda siempre." },
  { icon: CalendarDays, title: "Planifica el mes", caption: "Arma el calendario: campañas, promociones y piezas de contenido con fecha y objetivo." },
  { icon: Clapperboard, title: "Produce el contenido", caption: "Escribe guiones y escenas, y genera los videos listos para que los revises." },
  { icon: Send, title: "Publica en tus redes", caption: "Programa en Instagram, Facebook, TikTok y YouTube Shorts, con el texto adaptado a cada red." },
  { icon: ChartColumnIncreasing, title: "Analiza y mejora", caption: "Mide qué campañas traen clics y consultas a WhatsApp, y usa eso en el plan del mes siguiente." },
] as const;

const STEP_MS = 6500;

export function FlowDemo() {
  const [step, setStep] = useState(0);
  const reduced = useReducedMotion();
  const [wanted, setWanted] = useState<boolean | null>(null); // null = not chosen yet
  const playing = wanted ?? !reduced;
  const [cycle, setCycle] = useState(0); // remounts the scene so its animations replay
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!playing || !inView) return;
    const t = setTimeout(() => {
      setStep((s) => (s + 1) % CHAPTERS.length);
      setCycle((c) => c + 1);
    }, STEP_MS);
    return () => clearTimeout(t);
  }, [playing, inView, step, cycle]);

  const go = (i: number) => {
    setStep(i);
    setCycle((c) => c + 1);
  };
  const running = playing && inView;

  return (
    <div ref={rootRef} className="mx-auto max-w-5xl">
      <div className="overflow-hidden rounded-2xl border-2 border-foreground bg-[#0e2142]">
        {/* Window chrome */}
        <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
          <span className="size-3 rounded-full bg-[#ff5f57]" />
          <span className="size-3 rounded-full bg-[#febc2e]" />
          <span className="size-3 rounded-full bg-[#28c840]" />
          <span className="ml-3 hidden truncate rounded-md bg-white/5 px-3 py-1 text-xs text-white/50 sm:block">
            marketingai · Pizzería Don Leo · {CHAPTERS[step].title}
          </span>
          <button
            type="button"
            onClick={() => setWanted(!playing)}
            className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white hover:bg-white/20"
            aria-label={playing ? "Pausar" : "Reproducir"}
          >
            {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
            {playing ? "Pausar" : "Reproducir"}
          </button>
        </div>

        {/* Stage */}
        <div className="relative overflow-hidden p-5 text-white sm:h-[420px] sm:p-8">
          <div key={`${step}-${cycle}`} className="h-full max-sm:h-[385px] max-sm:overflow-hidden">
            {step === 0 && <SceneProfile />}
            {step === 1 && <SceneCalendar />}
            {step === 2 && <SceneProduce />}
            {step === 3 && <ScenePublish />}
            {step === 4 && <SceneResults />}
          </div>
          {/* Subtitle */}
          <div className="pointer-events-none px-1 pt-4 text-center max-sm:min-h-20 sm:absolute sm:inset-x-0 sm:bottom-0 sm:bg-gradient-to-t sm:from-[#0e2142] sm:via-[#0e2142]/90 sm:to-transparent sm:px-6 sm:pt-10 sm:pb-4">
            <p key={`cap-${step}-${cycle}`} className="animate-pop mx-auto max-w-2xl text-sm text-white/85 sm:text-base">
              <span className="font-semibold text-white">{step + 1}. {CHAPTERS[step].title}.</span> {CHAPTERS[step].caption}
            </p>
          </div>
        </div>

        {/* Chapters + progress */}
        <div className="grid grid-cols-5 border-t border-white/10">
          {CHAPTERS.map((c, i) => {
            const Icon = c.icon;
            const active = i === step;
            return (
              <button
                key={c.title}
                type="button"
                aria-label={c.title}
                aria-current={active ? "step" : undefined}
                onClick={() => go(i)}
                className={`relative flex flex-col items-center gap-1 px-1 py-3 text-[11px] font-medium transition-colors sm:flex-row sm:justify-center sm:gap-2 sm:text-xs ${
                  active ? "text-white" : i < step ? "text-white/75" : "text-white/60 hover:text-white"
                }`}
              >
                <Icon className="size-4" />
                <span className="hidden text-center sm:inline">{c.title}</span>
                <span className="absolute inset-x-0 top-0 h-0.5 bg-white/10">
                  {i < step && <span className="block h-full w-full bg-brisa" />}
                  {active && (
                    <span
                      key={`bar-${cycle}`}
                      className="animate-grow-x block h-full w-full bg-gradient-to-r from-brisa to-brisa"
                      style={{ animationDuration: `${STEP_MS}ms`, animationPlayState: running ? "running" : "paused" }}
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <p className="mt-3 text-center text-sm text-muted">Recorrido ilustrativo con un negocio de ejemplo.</p>
    </div>
  );
}

const d = (ms: number) => ({ animationDelay: `${ms}ms` });

function SceneProfile() {
  const fields = [
    ["Qué vendes", "Pizza familiar, combo 2x1 de viernes, postres"],
    ["A quién", "Familias y oficinas a 3 km, pedidos por WhatsApp"],
    ["Qué te hace distinto", "Masa madre con 48 horas de reposo"],
    ["Tono de marca", "Cercano, con humor, nada de tecnicismos"],
  ];
  return (
    <div className="grid h-full gap-6 sm:grid-cols-[1.2fr_1fr]">
      <div className="space-y-3">
        <p className="animate-pop text-xs font-semibold tracking-wider text-brisa uppercase">Perfil de marca</p>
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
      <div className="mt-1 grid flex-1 grid-cols-7 gap-1.5 pb-14">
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
    <div className="grid h-full gap-5 pb-14 sm:grid-cols-[1fr_1.3fr]">
      <div className="animate-pop space-y-2 rounded-2xl border border-white/10 bg-white/5 p-4 text-xs">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Sparkles className="size-4 text-brisa" /> Guion · Reel 15 s
        </p>
        {scenes.map((x, i) => (
          <div key={x.t} className="animate-pop rounded-lg bg-black/30 p-2.5" style={d(300 + i * 400)}>
            <p className="text-[10px] text-brisa uppercase">{x.t}</p>
            <p className="text-white/85">{x.s}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-3">
        <div className="grid flex-1 grid-cols-3 gap-2.5">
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
            <div className="animate-grow-x h-full bg-gradient-to-r from-brisa to-brisa" style={{ animationDuration: "3800ms", ...d(900) }} />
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
    <div className="flex h-full items-start justify-center gap-6 pb-14 sm:gap-10">
      <div className="animate-pop relative hidden h-[300px] w-[160px] shrink-0 overflow-hidden rounded-[28px] border-4 border-white/15 bg-gradient-to-br from-orange-500 via-rose-600 to-crepusculo sm:block">
        <div className="absolute inset-x-0 top-0 mx-auto mt-1.5 h-4 w-16 rounded-full bg-black/60" />
        <div className="absolute inset-x-3 bottom-4 space-y-1 text-[10px]">
          <p className="font-bold">@pizzeriadonleo</p>
          <p className="text-white/85">48 horas de reposo para la masa más rica 🍕 Viernes 2x1</p>
          <p className="text-white/70">#pizza #2x1</p>
        </div>
        <Play className="absolute inset-0 m-auto size-10 fill-white/80 text-white/80" />
      </div>
      <div className="w-full max-w-sm space-y-2.5">
        <p className="animate-pop text-xs font-semibold tracking-wider text-brisa uppercase">Programado en 4 redes</p>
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
    <div className="grid h-full gap-5 pb-14 sm:grid-cols-[1.3fr_1fr]">
      <div className="animate-pop rounded-2xl border border-white/10 bg-white/5 p-4">
        <div className="flex items-center justify-between text-xs">
          <p className="font-semibold">Campañas del mes</p>
          <div className="flex gap-3 text-white/60">
            <span className="flex items-center gap-1"><MousePointerClick className="size-3 text-sky-300" /> Clics</span>
            <span className="flex items-center gap-1"><MessageCircle className="size-3 text-emerald-300" /> Consultas</span>
          </div>
        </div>
        <div className="mt-4 flex h-[170px] items-end justify-around gap-3">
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
