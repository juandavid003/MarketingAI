"use client";

import { useEffect, useRef } from "react";
import { clamp01, makeField, mix, pose, type Field, type Pose, type Shape } from "@/lib/backdrop";
import { useReducedMotion } from "./ui";

const REACH = 130; // px around the pointer that push the pieces away
const EDGE = 48; // px around a text where the pieces fade

// The page's background: pieces of content that start loose and fall into
// place while scrolling (shapes in lib/backdrop.ts). Each section says its
// shape with data-shape and its texts with data-quiet. It only draws while something moves: scrolling, the
// pointer or the last bit of settling. With reduced motion it's a still grid.
export function Backdrop() {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const sections = [...document.querySelectorAll<HTMLElement>("[data-shape]")];
    const quiet = [...document.querySelectorAll<HTMLElement>("[data-quiet]")];
    const pointer = { x: -9999, y: -9999 };
    let field: Field = makeField(1, 1);
    let now: Pose[] = [];
    let colors = { fill: "", line: "" };
    let raf = 0;

    const target = (i: number, scroll: number, from: Shape, to: Shape, k: number): Pose => {
      const t = field.tiles[i];
      // Left to right, not all at once.
      const own = clamp01(k * 1.6 - (t.c / field.cols) * 0.6);
      const eased = own * own * (3 - 2 * own);
      return mix(pose(from, t, field, scroll), pose(to, t, field, scroll), eased);
    };

    const draw = (jump = false) => {
      raf = 0;
      const { w, h } = field;
      const scroll = reduced ? 0 : window.scrollY;
      let from = (reduced ? "calendar" : "loose") as Shape;
      let to: Shape = from;
      let k = 0;
      if (!reduced) {
        for (const s of sections) {
          const top = s.getBoundingClientRect().top;
          if (top > h * 0.95) break;
          from = to;
          to = s.dataset.shape as Shape;
          k = clamp01((h * 0.95 - top) / (h * 0.7));
        }
      }

      const texts = quiet.map((el) => el.getBoundingClientRect()).filter((r) => r.bottom > -EDGE && r.top < h + EDGE);

      let moving = false;
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < field.tiles.length; i++) {
        const goal = target(i, scroll, from, to, k);
        const dx = goal.x - pointer.x;
        const dy = goal.y - pointer.y;
        const dist = Math.hypot(dx, dy);
        const near = dist < REACH ? 1 - dist / REACH : 0;
        if (near > 0) {
          goal.x += (dx / (dist || 1)) * near * 46;
          goal.y += (dy / (dist || 1)) * near * 46;
          goal.turn += near * 0.8;
        }
        // Behind text the pieces almost vanish, so reading comes first.
        for (const r of texts) {
          const away = Math.hypot(Math.max(r.left - goal.x, 0, goal.x - r.right), Math.max(r.top - goal.y, 0, goal.y - r.bottom));
          if (away < EDGE) goal.alpha *= 0.12 + 0.88 * (away / EDGE);
        }
        const p = now[i];
        // Pieces that wrap around an edge reappear there instead of flying across.
        const snap = jump || !p || Math.abs(goal.x - p.x) > w * 0.6 || Math.abs(goal.y - p.y) > h * 0.6;
        const q = snap ? goal : mix(p, goal, 0.16);
        now[i] = q;
        if (Math.abs(goal.x - q.x) + Math.abs(goal.y - q.y) > 0.4 || Math.abs(goal.alpha - q.alpha) > 0.01) moving = true;
        if (q.alpha < 0.02) continue;

        const { s } = field.tiles[i];
        const outlined = i % 4 === 0;
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.rotate(q.turn);
        ctx.globalAlpha = q.alpha * (outlined ? 0.4 : 0.36) + near * 0.35 * q.alpha;
        ctx.beginPath();
        // Upright like a reel, or square like a post.
        const tall = i % 3 === 0 ? s * 1.5 : s;
        if (ctx.roundRect) ctx.roundRect(-s / 2, -tall / 2, s, tall, s * 0.24);
        else ctx.rect(-s / 2, -tall / 2, s, tall);
        if (outlined) {
          ctx.strokeStyle = colors.line;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        } else {
          ctx.fillStyle = colors.fill;
          ctx.fill();
        }
        ctx.restore();
      }
      if (moving && !raf) raf = requestAnimationFrame(() => draw());
    };

    const wake = () => {
      if (!raf) raf = requestAnimationFrame(() => draw());
    };
    const paint = () => {
      const css = getComputedStyle(document.documentElement);
      colors = { fill: css.getPropertyValue("--highlight").trim(), line: css.getPropertyValue("--brand").trim() };
      wake();
    };
    const resize = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w === field.w && h === field.h) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      field = makeField(w, h);
      now = [];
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

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-lvh w-full" />;
}
