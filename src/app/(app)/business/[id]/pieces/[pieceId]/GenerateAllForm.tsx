"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Wand2 } from "lucide-react";
import { generateAllScenesWithAi, type GenerateAllState } from "../../content-actions";
import { Button } from "@/components/ui/Button";
import { Select, Label } from "@/components/ui/Field";
import { CostChip } from "@/components/ui/CostChip";

export type WholeVideoOption = {
  id: string; // "auto" or a Higgsfield model
  label: string;
  totalUsd: number; // scenes to generate, at list price
  detail: string;
};

// One click for the whole script: Claude writes each scene's prompt seeing
// the whole reel, Higgsfield makes every clip (automatic = the right model
// per scene), and the takes land in their scenes ready to assemble.
export function GenerateAllForm({
  businessId,
  pieceId,
  available,
  options,
  defaultModel,
  textAi,
  sceneCount,
  missingCount,
  promptCostUsd,
}: {
  businessId: string;
  pieceId: string;
  available: boolean;
  options: WholeVideoOption[];
  defaultModel: string;
  textAi: string | null; // "Claude" | null
  sceneCount: number;
  missingCount: number; // scenes without a usable take
  promptCostUsd: number; // Claude writing the scene prompts
}) {
  const [state, action, pending] = useActionState(
    generateAllScenesWithAi.bind(null, businessId, pieceId),
    {} as GenerateAllState
  );
  const [modelId, setModelId] = useState(defaultModel);
  const [improve, setImprove] = useState(true);
  const selected = options.find((o) => o.id === modelId) ?? options[0];

  if (!available) {
    return (
      <p className="text-sm text-muted">
        Para generar el video con IA conecta Higgsfield.{" "}
        <Link href={`/business/${businessId}/settings`} className="font-medium text-brand hover:underline">
          Conectar →
        </Link>
      </p>
    );
  }

  return (
    <form action={action} className="space-y-3 text-sm">
      <input type="hidden" name="provider" value="higgsfield" />
      <div className="space-y-1">
        <Label htmlFor="generate-all-model">Modelo de video</Label>
        <Select id="generate-all-model" name="model" value={modelId} onChange={(e) => setModelId(e.target.value)}>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label} · ≈ US${o.totalUsd.toFixed(2)}
            </option>
          ))}
        </Select>
        {selected && <p className="text-xs text-muted">{selected.detail}</p>}
      </div>
      {textAi ? (
        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            name="improve"
            checked={improve}
            onChange={(e) => setImprove(e.target.checked)}
            className="mt-0.5 accent-[var(--brand)]"
          />
          <span>
            {textAi} escribe la descripción de cada escena para el modelo de video, viendo el guion completo para que
            todas tengan el mismo lugar, luz y estilo.
          </span>
        </label>
      ) : (
        <p className="text-xs text-muted">Conecta Claude para que escriba la descripción de cada escena antes de generarla.</p>
      )}
      {missingCount < sceneCount && (
        <label className="flex items-start gap-2">
          <input type="checkbox" name="replace" className="mt-0.5 accent-[var(--brand)]" />
          <span>Reemplazar también las escenas que ya tienen toma lista</span>
        </label>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          <Wand2 className="size-4" />
          {pending
            ? "Enviando..."
            : missingCount === sceneCount
              ? `Generar las ${sceneCount} escenas`
              : missingCount > 0
                ? `Generar las ${missingCount} que faltan`
                : "Generar escenas con IA"}
        </Button>
        {selected && <CostChip usd={selected.totalUsd} provider="Higgsfield" />}
        {textAi && improve && promptCostUsd > 0 && <CostChip usd={promptCostUsd} provider="Claude" />}
      </div>
      <p className="text-xs text-faint">
        Tarda unos minutos; puedes salir de esta página. Cuando todas estén listas, arma el video abajo.
      </p>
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
