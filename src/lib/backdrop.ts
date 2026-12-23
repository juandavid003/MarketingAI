// The shapes of the landing's background: fine lines that, as the page goes
// down, go from loose waves to a ribbon, to steps, to the lanes of each
// network and end as a rising curve. Pieces of content travel on them. Pure
// geometry; the canvas is app/(marketing)/landing/Backdrop.tsx, and the app
// draws the same lines in its next-step card (components/app/FlowLines.tsx).

export type Shape = "waves" | "ribbon" | "steps" | "lanes" | "growth";

// Height (0 top, 1 bottom) of line `v` (0..1, first to last) at `u` (0..1,
// left to right). `phase` moves with the scroll.
export function lineY(shape: Shape, v: number, u: number, phase: number): number {
  const c = v - 0.5;
  switch (shape) {
    case "waves":
      return 0.54 + c * 0.86 + 0.075 * Math.sin(u * 5.2 + v * 2.4 + phase) + 0.03 * Math.sin(u * 11 - v * 3.2 - phase * 1.5);
    case "ribbon":
      // The spread changes sign along the way, so the lines cross and twist.
      return 0.5 + 0.17 * Math.sin(u * 4.4 + phase * 0.8) + c * 0.62 * Math.cos(u * 4.2 + phase * 0.6);
    case "steps": {
      const s = u * 5 + 0.15 * Math.sin(phase);
      const n = Math.floor(s);
      return 0.9 - 0.15 * (n + smooth((s - n - 0.62) / 0.38)) + c * 0.26;
    }
    case "lanes": {
      const lane = Math.min(4, Math.floor(v * 5));
      return (lane + 0.5) / 5 + (v * 5 - lane - 0.5) * 0.075 + 0.008 * Math.sin(u * 6 + phase * 1.6 + lane);
    }
    case "growth":
      return 0.96 - (0.3 + v * 0.62) * Math.pow(u, 1.9) - v * 0.05 + 0.012 * Math.sin(u * 7 + phase);
  }
}

// From one shape to the next, left to right instead of all at once.
export function blend(k: number, u: number): number {
  return smooth(k * 1.6 - u * 0.6);
}

export type Rider = { line: number; at: number; speed: number; size: number; outlined: boolean };

// The pieces of content that travel on the lines. Same ones on every visit.
export function makeRiders(count: number, lines: number): Rider[] {
  return Array.from({ length: count }, (_, i) => ({
    line: Math.round((((i * 7) % count) / Math.max(1, count - 1)) * (lines - 1)),
    at: (i * 0.618034) % 1,
    speed: (i % 2 ? 1 : 0.6) * 0.00022,
    size: 9 + ((i * 5) % 9),
    outlined: i % 3 === 0,
  }));
}

// Where a rider is along its line: they go in and out past both edges.
export const riderAt = (r: Rider, scroll: number) => mod(r.at + scroll * r.speed, 1.1) - 0.05;

export const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const smooth = (n: number) => {
  const t = clamp01(n);
  return t * t * (3 - 2 * t);
};
const mod = (n: number, m: number) => ((n % m) + m) % m;
