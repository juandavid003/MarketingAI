"use client";

import { useEffect, useRef } from "react";
import { blend, clamp01, lineY, makeRiders, riderAt, type Rider, type Shape } from "@/lib/backdrop";
import { useReducedMotion } from "./ui";

const REACH = 170; // px around the pointer where the lines open up
const EASE = 0.14; // how much of the way is covered per frame

// The page's background: fine lines that change shape while scrolling, with
// pieces of content travelling on them (shapes in lib/backdrop.ts). Each
// section says its shape with data-shape and its texts with data-quiet. It
// only draws while something moves: the scroll, the pointer or the last bit
// of settling. With reduced motion it's a still wave.
export function Backdrop() {
  const ref = useRef<HTMLCanvasElement>(null);
  const lights = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const sections = [...document.querySelectorAll<HTMLElement>("[data-shape]")];
    const quiet = [...document.querySelectorAll<HTMLElement>("[data-quiet]")];
    const pointer = { x: -9999, y: -9999 };
    let w = 0;
    let h = 0;
    let lines = 0;
    let points = 0; // per line
    let ys = new Float32Array(0); // where every point is now
    let riders: Rider[] = [];
    let scroll = 0; // follows the real one, softly
    let colors = { soft: "", line: "", deep: "" };
    let raf = 0;

    const draw = (jump = false) => {
      raf = 0;
      const realScroll = reduced ? 0 : window.scrollY;
      scroll = jump ? realScroll : scroll + (realScroll - scroll) * EASE;
      if (Math.abs(realScroll - scroll) < 0.5) scroll = realScroll;
      const phase = scroll * 0.0021;

      let from: Shape = "waves";
      let to: Shape = "waves";
      let k = 0;
      if (!reduced) {
        for (const s of sections) {
          const top = s.getBoundingClientRect().top;
          if (top > h * 0.95) break;
          from = to;
          to = s.dataset.shape as Shape;
          k = clamp01((h * 0.95 - top) / (h * 0.75));
        }
      }

      let moving = scroll !== realScroll;
      ctx.clearRect(0, 0, w, h);

      // Two lights behind, for depth: plain layers, moved without repainting.
      const [one, two] = lights.current?.children ?? [];
      if (one) (one as HTMLElement).style.transform = `translate3d(${-45 * Math.sin(phase * 0.35) ** 2}vw, 0, 0)`;
      if (two) (two as HTMLElement).style.transform = `translate3d(${50 * Math.sin(phase * 0.3) ** 2}vw, 0, 0)`;

      const ink = ctx.createLinearGradient(0, 0, w, 0);
      ink.addColorStop(0, colors.soft);
      ink.addColorStop(0.55, colors.line);
      ink.addColorStop(1, colors.deep);
      ctx.strokeStyle = ink;
      ctx.lineJoin = "round";
      // The fine ones in one stroke, the strong ones in another.
      const fine = new Path2D();
      const strong = new Path2D();
      for (let i = 0; i < lines; i++) {
        const v = i / (lines - 1);
        const path = i % 6 === 2 ? strong : fine;
        let px = 0;
        let py = 0;
        for (let j = 0; j < points; j++) {
          const u = j / (points - 1);
          const x = u * w;
          const a = lineY(from, v, u, phase);
          let goal = (a + (lineY(to, v, u, phase) - a) * blend(k, u)) * h;
          const dx = x - pointer.x;
          const dy = goal - pointer.y;
          const d = Math.hypot(dx, dy);
          if (d < REACH) goal += Math.sign(dy || 1) * (1 - d / REACH) ** 2 * 60;
          const at = i * points + j;
          const y = jump ? goal : ys[at] + (goal - ys[at]) * EASE * 1.3;
          if (Math.abs(goal - y) > 0.4) moving = true;
          ys[at] = y;
          // Curves through the middle of each pair of points.
          if (j === 0) path.moveTo(x, y);
          else path.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
          px = x;
          py = y;
        }
        path.lineTo(px, py);
      }
      ctx.globalAlpha = 0.3;
      ctx.lineWidth = 1;
      ctx.stroke(fine);
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 1.8;
      ctx.stroke(strong);

      for (const r of riders) {
        const u = riderAt(r, scroll);
        const f = clamp01(u) * (points - 1);
        const j = Math.min(points - 2, Math.floor(f));
        const y0 = ys[r.line * points + j];
        const y1 = ys[r.line * points + j + 1];
        ctx.save();
        ctx.translate(u * w, y0 + (y1 - y0) * (f - j));
        ctx.rotate(Math.atan2(y1 - y0, w / (points - 1)));
        ctx.beginPath();
        // Upright like a reel.
        if (ctx.roundRect) ctx.roundRect(-r.size / 2, -r.size * 0.7, r.size, r.size * 1.4, r.size * 0.26);
        else ctx.rect(-r.size / 2, -r.size * 0.7, r.size, r.size * 1.4);
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = r.outlined ? colors.soft : colors.line;
        ctx.fill();
        ctx.restore();
      }

      // Behind text the drawing almost vanishes, so reading comes first.
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "#000";
      ctx.globalAlpha = 0.3;
      for (const el of quiet) {
        const b = el.getBoundingClientRect();
        if (b.width === 0 || b.bottom < -60 || b.top > h + 60) continue;
        for (let e = 0; e < 7; e++) {
          const pad = 52 - e * 8;
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(b.left - pad, b.top - pad, b.width + pad * 2, b.height + pad * 2, pad + 12);
          else ctx.rect(b.left - pad, b.top - pad, b.width + pad * 2, b.height + pad * 2);
          ctx.fill();
        }
      }
      ctx.globalCompositeOperation = "source-over";

      if (moving && !raf) raf = requestAnimationFrame(() => draw());
    };

    const wake = () => {
      if (!raf) raf = requestAnimationFrame(() => draw());
    };
    const paint = () => {
      const css = getComputedStyle(document.documentElement);
      const get = (name: string) => css.getPropertyValue(name).trim();
      colors = { soft: get("--highlight"), line: get("--grad-c"), deep: get("--brand") };
      wake();
    };
    const resize = () => {
      if (canvas.clientWidth === w && canvas.clientHeight === h) return;
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const small = w < 640;
      lines = small ? 20 : 34;
      points = small ? 28 : 56;
      ys = new Float32Array(lines * points);
      riders = makeRiders(small ? 9 : 20, lines);
      cancelAnimationFrame(raf);
      draw(true);
    };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      wake();
    };
    const onLeave = () => {
      pointer.x = pointer.y = -9999;
      wake();
    };

    paint();
    resize();
    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    scheme.addEventListener("change", paint);
    if (!reduced) {
      window.addEventListener("scroll", wake, { passive: true });
      window.addEventListener("pointermove", onPointer, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
    }
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      scheme.removeEventListener("change", paint);
      window.removeEventListener("scroll", wake);
      window.removeEventListener("pointermove", onPointer);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [reduced]);

  const light = "absolute size-[max(60vw,420px)] rounded-full opacity-30 will-change-transform dark:opacity-10";
  const glow = { backgroundImage: "radial-gradient(closest-side, var(--highlight), color-mix(in srgb, var(--highlight) 0%, transparent))" };
  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-lvh overflow-hidden">
      <div ref={lights}>
        <div className={`${light} -top-[15vw] right-[-12vw]`} style={glow} />
        <div className={`${light} -bottom-[25vw] left-[-15vw]`} style={glow} />
      </div>
      <canvas ref={ref} className="absolute inset-0 size-full" />
    </div>
  );
}
