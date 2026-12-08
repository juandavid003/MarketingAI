"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Wand2 } from "lucide-react";
import { generateAllScenesWithAi, type GenerateAllState } from "../../content-actions";
import { Button } from "@/components/ui/Button";
import { Select, Label } from "@/components/ui/Field";

// One click for the whole script: the text AI (Claude) writes each scene's
// prompt seeing the whole reel, the video AI (e.g. Higgsfield) makes every
// clip, and the takes land in their scenes ready to assemble.
export function GenerateAllForm({
  businessId,
  pieceId,
  providers,
  defaultProvider,
  textAi,
  sceneCount,
  missingCount,
}: {
  businessId: string;
  pieceId: string;
  providers: { id: string; label: string; available: boolean }[];
  defaultProvider: string | null;
  textAi: string | null; // "Claude" | "OpenAI" | null
  sceneCount: number;
  missingCount: number; // scenes without a usable take
}) {
  const [state, action, pending] = useActionState(
    generateAllScenesWithAi.bind(null, businessId, pieceId),
    {} as GenerateAllState
  );
  const usable = providers.filter((p) => p.available);

  if (usable.length === 0) {
    return (
      <p className="text-sm text-muted">
        Para generar el video con IA agrega una key de video (Higgsfield, Gemini, fal.ai u OpenAI).{" "}
        <Link href={`/business/${businessId}/settings`} className="text-brand hover:underline">
          Configúrala →
        </Link>
      </p>
    );
  }

  return (
    <form action={action} className="space-y-3 text-sm">
      <div className="space-y-1">
        <Label htmlFor="generate-all-provider">Video con</Label>
        <Select id="generate-all-provider" name="provider" defaultValue={defaultProvider ?? usable[0].id}>
          {providers.map((p) => (
            <option key={p.id} value={p.id} disabled={!p.available}>
              {p.label}
              {!p.available ? " (falta la key)" : ""}
            </option>
          ))}
        </Select>
      </div>
      {textAi ? (
        <label className="flex items-start gap-2">
          <input type="checkbox" name="improve" defaultChecked className="mt-0.5" />
          <span>
            {textAi} escribe la descripción de cada escena para el modelo de video, viendo el guion completo para que
            todas las escenas tengan el mismo lugar, luz y estilo.
          </span>
        </label>
      ) : (
        <p className="text-xs text-muted">
          Configura Claude como IA de texto para que escriba la descripción de cada escena antes de generarla.
        </p>
      )}
      {missingCount < sceneCount && (
        <label className="flex items-start gap-2">
          <input type="checkbox" name="replace" className="mt-0.5" />
          <span>Reemplazar también las escenas que ya tienen toma lista</span>
        </label>
      )}
      <p className="text-xs text-muted">
        Se genera con tus keys; cada proveedor te cobra lo que generes. Tarda unos minutos; puedes salir de esta página.
        Cuando todas estén listas, arma el video abajo.
      </p>
      <Button type="submit" size="sm" disabled={pending}>
        <Wand2 className="size-3.5" />
        {pending
          ? "Enviando..."
          : missingCount === sceneCount
            ? `Generar las ${sceneCount} escenas con IA`
            : missingCount > 0
              ? `Generar las ${missingCount} que faltan`
              : "Generar escenas con IA"}
      </Button>
      {state.error && <p className="text-red-700 dark:text-red-400">{state.error}</p>}
      {state.started != null && (
        <p className="text-green-700 dark:text-green-400">
          Generando {state.started} {state.started === 1 ? "escena" : "escenas"}
          {state.improvedBy ? `; ${state.improvedBy} está escribiendo sus descripciones` : ""}.
        </p>
      )}
    </form>
  );
}
