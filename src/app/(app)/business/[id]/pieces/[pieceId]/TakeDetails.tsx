import { CheckCircle2, AlertTriangle, Loader2, Eye, Wand2 } from "lucide-react";
import { videoModelName } from "@/lib/aiCatalog";
import { fileUrl } from "@/lib/storage";
import { parseReview } from "@/lib/takeReview";
import { isTakeStalled } from "@/lib/jobs/processTake";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { retryTake } from "../../content-actions";

// One uploaded take: preview, processing state and the review verdict
// ("conviene volver a grabar … porque …"), with what was actually checked.
export function TakeDetails({
  businessId,
  pieceId,
  take,
  label,
}: {
  businessId: string;
  pieceId: string;
  take: {
    id: string;
    originalPath: string;
    status: string;
    source: string;
    aiModel: string | null;
    errorMessage: string | null;
    review: string | null;
    updatedAt: Date;
  };
  label: string;
}) {
  const review = parseReview(take.review);
  const stalled = isTakeStalled(take);
  const generating = take.status === "generating" && !stalled;
  const busy = ["uploaded", "processing"].includes(take.status) && !stalled;

  return (
    <div className="flex flex-wrap items-start gap-3">
      {take.status !== "generating" && !(take.source === "ai" && take.status === "error") && (
        <video src={fileUrl(take.originalPath)} controls preload="metadata" className="w-28 rounded-md border border-border" />
      )}
      <div className="min-w-0 flex-1 space-y-1.5 text-sm">
        {take.source === "ai" && (
          <Badge tone="brand">
            <Wand2 className="size-3" /> Generada con IA{take.aiModel ? ` · ${videoModelName(take.aiModel.split(":").slice(1).join(":"))}` : ""}
          </Badge>
        )}
        {generating && (
          <Badge tone="warning">
            <Loader2 className="size-3 animate-spin" /> Generando con IA... puede tardar unos minutos
          </Badge>
        )}
        {busy && (
          <Badge tone="warning">
            <Loader2 className="size-3 animate-spin" /> Revisando la toma...
          </Badge>
        )}
        {take.status === "error" && <p className="text-red-700 dark:text-red-400">No se pudo procesar: {take.errorMessage}</p>}
        {stalled && (
          <p className="text-muted">{take.status === "generating" ? "La generación se interrumpió." : "La revisión se interrumpió."}</p>
        )}
        {(take.status === "error" || stalled) && (
          <form action={retryTake.bind(null, businessId, pieceId, take.id)}>
            <Button type="submit" size="sm" variant="secondary">
              Reintentar
            </Button>
          </form>
        )}
        {take.status === "ready" && review?.verdict === "ok" && (
          <p className="flex items-center gap-1.5 font-medium text-green-700 dark:text-green-400">
            <CheckCircle2 className="size-4" /> Toma lista
          </p>
        )}
        {take.status === "ready" && review?.verdict === "rerecord" && (
          <div className="rounded-md bg-amber-50 p-3 dark:bg-amber-950/50">
            <p className="flex items-center gap-1.5 font-medium text-amber-800 dark:text-amber-300">
              <AlertTriangle className="size-4" /> Conviene volver a grabar {label}
            </p>
            <ul className="mt-1 list-disc pl-5 text-amber-900 dark:text-amber-200">
              {review.reasons.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>
        )}
        {review?.tip && <p className="text-muted">Consejo: {review.tip}</p>}
        {review?.notes.map((n, i) => (
          <p key={i} className="text-muted">
            {n}
          </p>
        ))}
        {review && (
          <p className="flex flex-wrap items-center gap-1 text-xs text-faint">
            {review.visual && <Eye className="size-3.5" />}
            {review.visual
              ? review.checkedBy === "rules+visual_ai"
                ? "Claude revisó la imagen (encuadre, luz, enfoque, contenido); la voz y la duración, por reglas."
                : "Revisamos imagen y audio."
              : review.checkedBy === "rules+audio_ai"
                ? "Revisamos el audio y lo dicho frente al guion."
                : "Revisión básica de duración y voz. Con tu key de Claude también revisamos la imagen."}
          </p>
        )}
      </div>
    </div>
  );
}
