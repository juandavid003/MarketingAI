// The line that runs down the landing's background, joining one section to
// the next: it goes down one margin, crosses at the start of a section and
// ends at the price. Pure geometry; drawn by app/(marketing)/landing/Backdrop.tsx.

export type Point = { x: number; y: number };
export type Rail = {
  points: Point[]; // corners, in page px
  total: number;
  stops: { y: number; at: number }[]; // scroll height → how much of the line is drawn
};

const CROSS = 140; // px of scroll, before and after a section starts, that a crossing takes

// `tops`: where each section starts; the last one is the price, where the
// line goes to the middle and down to `end`.
export function makeRail(width: number, margin: number, tops: number[], end: number): Rail {
  const mid = width / 2;
  const points: Point[] = [{ x: mid, y: tops[0] }];
  const stops: Rail["stops"] = [{ y: tops[0] - CROSS, at: 0 }];
  let total = 0;
  const go = (x: number, y: number) => {
    const last = points[points.length - 1];
    total += Math.abs(x - last.x) + Math.abs(y - last.y);
    points.push({ x, y });
  };
  tops.forEach((top, i) => {
    if (i > 0) {
      go(points[points.length - 1].x, top);
      stops.push({ y: Math.max(stops[stops.length - 1].y, top - CROSS), at: total });
    }
    go(i === tops.length - 1 ? mid : i % 2 ? width - margin : margin, top);
    stops.push({ y: Math.max(stops[stops.length - 1].y, top + CROSS), at: total });
  });
  go(mid, end);
  stops.push({ y: Math.max(stops[stops.length - 1].y, end), at: total });
  return { points, total, stops };
}

// How much of the line is drawn when the eye is at height `y`.
export function drawnAt(rail: Rail, y: number): number {
  const { stops } = rail;
  if (y <= stops[0].y) return 0;
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1];
    const b = stops[i];
    if (y < b.y) return a.at + ((y - a.y) / (b.y - a.y)) * (b.at - a.at);
  }
  return rail.total;
}

// SVG path with softened corners.
export function railPath({ points }: Rail, radius = 18): string {
  let d = `M${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b, c] = [points[i - 1], points[i], points[i + 1]];
    const from = toward(b, a, radius);
    const to = toward(b, c, radius);
    d += `L${from.x} ${from.y}Q${b.x} ${b.y} ${to.x} ${to.y}`;
  }
  const last = points[points.length - 1];
  return `${d}L${last.x} ${last.y}`;
}

function toward(from: Point, to: Point, by: number): Point {
  const far = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const k = Math.min(by, far / 2) / far;
  return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
}
