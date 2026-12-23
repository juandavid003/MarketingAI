"use client";

import { useEffect, useRef, useState } from "react";
import { Brain, CalendarDays, Clapperboard, Send, ChartColumnIncreasing } from "lucide-react";
import { AppWindow } from "./AppWindow";
import { CalendarScreen, ProfileScreen, PublishingScreen, ResultsScreen, VideosScreen } from "./sample";
import { useReducedMotion } from "./ui";

const STEPS = [
  { icon: Brain, module: "business", tab: "profile", title: "Aprende tu negocio", caption: "Le cuentas una vez qué vendes y a quién." },
  { icon: CalendarDays, module: "distribute", tab: "calendar", title: "Planifica el mes", caption: "Campañas y piezas, con fecha y objetivo." },
  { icon: Clapperboard, module: "create", tab: "videos", title: "Produce el contenido", caption: "Guiones y videos listos para que los apruebes." },
  { icon: Send, module: "distribute", tab: "publishing", title: "Publica en tus redes", caption: "Cada red a su hora y con su texto." },
  { icon: ChartColumnIncreasing, module: "learn", tab: "results", title: "Mide y mejora", caption: "Lo que trajo consultas se repite." },
] as const;

// How it works, driven by the scroll: the app itself (AppWindow) stays
// in place while the page advances through the five steps. A click on a step scrolls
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
      <div className="story-pin mx-auto grid max-w-[88rem] content-center gap-6 px-4 sm:px-6 lg:grid-cols-[270px_1fr] lg:items-center lg:gap-8">
        <ol data-quiet className="relative flex justify-between lg:block lg:space-y-1 lg:pl-6" aria-label="Pasos">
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
                  <span className={`hidden text-[1.35rem] leading-tight font-extrabold tracking-tight transition-opacity duration-300 lg:block ${on ? "" : "opacity-70 group-hover:opacity-100"}`}>{s.title}</span>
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
        <p data-quiet className="min-h-14 text-center lg:hidden" aria-live="polite">
          <strong className="block text-xl font-extrabold tracking-tight">{STEPS[step].title}</strong>
          <span className="text-muted">{STEPS[step].caption}</span>
        </p>
        <AppWindow module={STEPS[step].module} tab={STEPS[step].tab} width={1120} className="h-[min(470px,calc(100svh-290px))] min-h-[290px] lg:h-[min(640px,calc(100svh-120px))]">
          <div key={step} className="animate-pop h-full">
            {step === 0 && <ProfileScreen />}
            {step === 1 && <CalendarScreen />}
            {step === 2 && <VideosScreen />}
            {step === 3 && <PublishingScreen />}
            {step === 4 && <ResultsScreen />}
          </div>
        </AppWindow>
      </div>
    </div>
  );
}
