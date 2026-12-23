import { Coins } from "lucide-react";
import { formatCredits } from "@/lib/plan";
import { cn } from "./cn";

// What an action will take from the credits, next to the button that spends
// them. An estimate: the real cost is what's charged.
export function CostChip({ usd, note, className }: { usd: number; note?: string; className?: string }) {
  return (
    <span
      title="Costo aproximado en créditos. Lo que falla no se cobra."
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-xs font-medium text-muted ring-1 ring-border ring-inset tabular-nums",
        className
      )}
    >
      <Coins className="size-3 text-amber-500" />
      {usd < 0.01 ? "" : "≈ "}
      {formatCredits(usd)} créditos
      {note ? <span className="text-faint">· {note}</span> : null}
    </span>
  );
}
