import { Coins } from "lucide-react";
import { approxUsd } from "@/lib/aiCatalog";
import { cn } from "./cn";

// What an action will cost on the client's own AI account, next to the
// button that spends it. An estimate: the real cost is recorded per call.
export function CostChip({
  usd,
  provider,
  note,
  className,
}: {
  usd: number;
  provider: "Claude" | "Higgsfield";
  note?: string;
  className?: string;
}) {
  return (
    <span
      title="Costo estimado en tu propia cuenta. El costo real queda registrado en Negocio → IA y consumo."
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-xs font-medium text-muted ring-1 ring-border ring-inset tabular-nums",
        className
      )}
    >
      <Coins className="size-3 text-amber-500" />
      {approxUsd(usd)} · {provider}
      {note ? <span className="text-faint">· {note}</span> : null}
    </span>
  );
}
