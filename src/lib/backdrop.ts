// The shapes of the landing's background: the same loose pieces of content
// that, as the page goes down, line up as a calendar, travel in lanes (the
// networks), pile up as bars and follow a rising curve. Pure geometry; the
// canvas is app/(marketing)/landing/Backdrop.tsx.

export type Shape = "loose" | "calendar" | "lanes" | "bars" | "growth";

export type Tile = { c: number; r: number; a: number; b: number; s: number }; // cell, two random numbers, size
export type Pose = { x: number; y: number; turn: number; alpha: number };
export type Field = { w: number; h: number; cell: number; cols: number; rows: number; tiles: Tile[] };

// Same numbers on every visit.
function random(seed: number): () => number {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeField(w: number, h: number): Field {
  const cell = w < 640 ? 46 : 64;
  const cols = Math.ceil(w / cell);
  const rows = Math.ceil(h / cell);
  const next = random(7);
  const tiles = Array.from({ length: cols * rows }, (_, i) => ({
    c: i % cols,
    r: Math.floor(i / cols),
    a: next(),
    b: next(),
    s: (0.16 + next() * 0.2) * cell,
  }));
  return { w, h, cell, cols, rows, tiles };
}

export function pose(shape: Shape, t: Tile, f: Field, scroll: number): Pose {
  const { w, h, cell, cols, rows } = f;
  switch (shape) {
    case "loose":
      // Each at its own depth, so scrolling moves them apart.
      return { x: t.a * w, y: mod(t.b * h - scroll * (0.05 + t.s / cell / 3), h + cell) - cell / 2, turn: (t.a - 0.5) * 2.4, alpha: 0.9 };
    case "calendar":
      return { x: (t.c + 0.5) * (w / cols), y: (t.r + 0.5) * (h / rows), turn: 0, alpha: 0.6 };
    case "lanes": {
      const lane = t.r % 5;
      const speed = (lane % 2 ? 1 : -1) * (0.12 + lane * 0.03);
      const span = w + cell * 2;
      return { x: mod((t.c + t.a * 0.6) * cell + t.r * 37 + scroll * speed, span) - cell, y: ((lane + 0.5) / 5) * h + (t.b - 0.5) * 10, turn: 0, alpha: t.r < 10 ? 0.75 : 0 };
    }
    case "bars": {
      const tall = Math.round(rows * (0.12 + 0.72 * Math.pow((t.c + 1) / cols, 1.5) + (t.c % 3) * 0.05));
      return { x: (t.c + 0.5) * (w / cols), y: h - (t.r + 0.5) * cell * 0.62, turn: 0, alpha: t.r < tall ? 0.8 : 0 };
    }
    case "growth": {
      const u = (t.c + t.a) / cols;
      return { x: u * w, y: h * (0.94 - 0.74 * u * u) + (t.r - rows / 2) * cell * 0.34 * (0.4 + u), turn: -Math.atan((1.48 * u * h) / w), alpha: 0.85 };
    }
  }
}

export function mix(p: Pose, q: Pose, k: number): Pose {
  return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k, turn: p.turn + (q.turn - p.turn) * k, alpha: p.alpha + (q.alpha - p.alpha) * k };
}

export const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const mod = (n: number, m: number) => ((n % m) + m) % m;
