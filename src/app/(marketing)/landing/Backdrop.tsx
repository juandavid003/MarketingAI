"use client";

import { useEffect, useRef, useState } from "react";
import { drawnAt, makeRail, railPath, type Rail } from "@/lib/backdrop";
import { useReducedMotion } from "./ui";

// The page's background: a hairline grid and one line that advances with the
// scroll, joining the sections marked with data-rail up to the price
// ([data-rail-end]). It scrolls with the page and only moves while the
// visitor does. With reduced motion the line is simply complete.
export function Backdrop() {
  const box = useRef<HTMLDivElement>(null);
  const drawn = useRef<SVGPathElement>(null);
  const tip = useRef<SVGCircleElement>(null);
  const [rail, setRail] = useState<Rail | null>(null);
  const reduced = useReducedMotion();

  // The sections move when the window changes or something opens.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const page = el.getBoundingClientRect();
      const top = (n: Element) => Math.round(n.getBoundingClientRect().top - page.top);
      const tops = [...document.querySelectorAll("[data-rail]")].map(top);
      const end = document.querySelector("[data-rail-end]");
      if (tops.length > 0 && end) setRail(makeRail(el.clientWidth, el.clientWidth < 1024 ? 7 : 12, tops, top(end)));
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = box.current;
    const path = drawn.current;
    if (!el || !path || !rail) return;
    const real = path.getTotalLength();
    let raf = 0;
    let now: number | null = null;
    const draw = () => {
      raf = 0;
      const goal = reduced ? rail.total : drawnAt(rail, window.innerHeight * 0.62 - el.getBoundingClientRect().top);
      now = now == null || Math.abs(goal - now) < 0.5 ? goal : now + (goal - now) * 0.16;
      path.style.strokeDashoffset = String(1 - now / rail.total);
      path.style.opacity = now > 0 ? "1" : "0";
      const p = path.getPointAtLength((now / rail.total) * real);
      tip.current?.setAttribute("transform", `translate(${p.x} ${p.y})`);
      if (tip.current) tip.current.style.opacity = now > 0 && now < rail.total ? "1" : "0";
      if (now !== goal) raf = requestAnimationFrame(draw);
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };
    draw();
    window.addEventListener("scroll", wake, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", wake);
    };
  }, [rail, reduced]);

  const d = rail ? railPath(rail) : "";
  return (
    <div ref={box} aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="blueprint absolute inset-0" />
      {rail && (
        <svg className="absolute inset-0 size-full" fill="none">
          <path d={d} stroke="var(--border-strong)" />
          <path ref={drawn} d={d} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1} stroke="var(--brand)" strokeWidth={2} style={{ opacity: 0 }} />
          <circle ref={tip} r={4.5} fill="var(--brand)" stroke="var(--background)" strokeWidth={3} style={{ opacity: 0 }} />
        </svg>
      )}
    </div>
  );
}
