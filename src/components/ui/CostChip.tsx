"use client";

import { Coins } from "lucide-react";
import { useFormatCost } from "./CostUnit";
import { cn } from "./cn";

// What an action will cost, next to the button that spends it: credits for
// clients, dollars in the platform owner's businesses. An estimate: the real
// cost is what's charged.
export function CostChip({ usd, note, className }: { usd: number; note?: string; className?: string }) {
  const format = useFormatCost();
  return (
    <span
      title="Costo aproximado. Lo que falla no se cobra."
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-xs font-medium text-muted ring-1 ring-border ring-inset tabular-nums",
        className
      )}
    >
      <Coins className="size-3 text-amber-500" />
      {usd < 0.01 ? "" : "≈ "}
      {format(usd)}
      {note ? <span className="text-faint">· {note}</span> : null}
    </span>
  );
}
