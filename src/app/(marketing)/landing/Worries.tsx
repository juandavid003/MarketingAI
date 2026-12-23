"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";

const WORRIES = [
  ["No sé qué publicar", "El mes, planificado"],
  ["Publico cuando me acuerdo", "Sale solo, a su hora"],
  ["Grabar me quita horas", "Videos ya hechos"],
  ["No sé qué funciona", "Ves qué trae consultas"],
] as const;

// Each worry is crossed out, and answered, as it reaches the middle of the
// screen; scrolling back undoes it.
export function Worries() {
  return (
    <ul data-quiet className="space-y-10 sm:space-y-14">
      {WORRIES.map(([worry, fix]) => (
        <Worry key={worry} worry={worry} fix={fix} />
      ))}
    </ul>
  );
}

function Worry({ worry, fix }: { worry: string; fix: string }) {
  const ref = useRef<HTMLLIElement>(null);
  const [solved, setSolved] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setSolved(e.isIntersecting || e.boundingClientRect.top < 0), { rootMargin: "0px 0px -35% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <li ref={ref} className={`worry grid gap-2 lg:grid-cols-2 lg:items-center lg:gap-10 ${solved ? "is-solved" : ""}`}>
      <p className="text-2xl font-bold tracking-tight text-muted sm:text-4xl lg:text-right">
        <span className="worry-text">{worry}</span>
      </p>
      <p className="worry-fix flex items-center gap-3 text-2xl font-extrabold tracking-tight sm:text-4xl">
        <ArrowRight className="size-6 shrink-0 text-brand sm:size-8" aria-hidden />
        {fix}
      </p>
    </li>
  );
}
