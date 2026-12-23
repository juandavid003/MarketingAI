import { lineY } from "@/lib/backdrop";

const LINES = 12;
const POINTS = 24;
const PATHS = Array.from({ length: LINES }, (_, i) => {
  const at = (j: number) => `${((j / (POINTS - 1)) * 600).toFixed(1)} ${(lineY("growth", i / (LINES - 1), j / (POINTS - 1), 1) * 200).toFixed(1)}`;
  return `M${Array.from({ length: POINTS }, (_, j) => at(j)).join("L")}`;
});

// The landing's rising lines, still, behind a dark card of the app.
export function FlowLines({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 600 200" preserveAspectRatio="none" fill="none" stroke="#9dcbff" aria-hidden className={className}>
      {PATHS.map((d, i) => (
        <path key={i} d={d} strokeWidth={i % 4 === 1 ? 1.8 : 1} opacity={i % 4 === 1 ? 0.55 : 0.25} vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}
