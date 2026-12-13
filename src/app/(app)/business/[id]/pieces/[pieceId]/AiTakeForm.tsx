"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Wand2, Sparkles, Star } from "lucide-react";
import {
  generateTakeWithAi,
  improveScenePrompt,
  type ImprovePromptState,
  type UploadTakeState,
} from "../../content-actions";
import { Button } from "@/components/ui/Button";
import { Select, Textarea, Label } from "@/components/ui/Field";
import { CostChip } from "@/components/ui/CostChip";

export type SceneModelOption = {
  id: string;
  name: string;
  tagline: string;
  costUsd: number | null; // this scene, at list price
  recommended: boolean;
};

const KIND_LABEL = {
  action: "escena con acción",
  still: "escena de producto o lugar",
  mixed: "escena mixta",
} as const;

// "¿No puedes grabarla?" — which Higgsfield model makes the clip (the one
// recommended for this scene preselected, with why and its price), what it
// shows and what the voice says; Claude can polish the description.
export function AiTakeForm({
  businessId,
  pieceId,
  sceneNumber,
  defaultVisual,
  defaultNarration,
  models,
  defaultModel,
  reason,
  kind,
  available,
  textAi,
  hasTake,
}: {
  businessId: string;
  pieceId: string;
  sceneNumber: number;
  defaultVisual: string;
  defaultNarration: string;
  models: SceneModelOption[];
  defaultModel: string;
  reason: string;
  kind: keyof typeof KIND_LABEL;
  available: boolean; // Higgsfield key saved
  textAi: string | null; // "Claude" | null
  hasTake: boolean;
}) {
  const [genState, generateAction, generating] = useActionState(
    generateTakeWithAi.bind(null, businessId, pieceId, sceneNumber),
    {} as UploadTakeState
  );
  const [improveState, improveAction, improving] = useActionState(
    improveScenePrompt.bind(null, businessId, pieceId, sceneNumber),
    {} as ImprovePromptState
  );

  const [modelId, setModelId] = useState(defaultModel);
  const [visual, setVisual] = useState(defaultVisual);
  // Apply an improved description once, keeping later manual edits.
  const [applied, setApplied] = useState<string | undefined>(undefined);
  if (improveState.visual && improveState.visual !== applied) {
    setApplied(improveState.visual);
    setVisual(improveState.visual);
  }
  const selected = models.find((m) => m.id === modelId);

  if (!available) {
    return (
      <p className="text-xs text-muted">
        Para generar escenas con IA conecta Higgsfield.{" "}
        <Link href={`/business/${businessId}/settings`} className="font-medium text-brand hover:underline">
          Conectar →
        </Link>
      </p>
    );
  }

  return (
    <details className="group rounded-lg border border-dashed border-border bg-background/40 p-3 text-sm">
      <summary className="flex cursor-pointer items-center gap-1.5 font-medium text-brand">
        <Wand2 className="size-3.5" /> {hasTake ? "Reemplazar con una toma generada con IA" : "¿No puedes grabarla? Genérala con IA"}
      </summary>
      <form action={generateAction} className="mt-3 space-y-3">
        <input type="hidden" name="provider" value="higgsfield" />
        <div className="space-y-1">
          <Label htmlFor={`model-${sceneNumber}`}>Modelo de video</Label>
          <Select id={`model-${sceneNumber}`} name="model" value={modelId} onChange={(e) => setModelId(e.target.value)}>
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} · {m.tagline}
                {m.costUsd != null ? ` · ≈ US$${m.costUsd.toFixed(2)}` : ""}
                {m.recommended ? " — recomendado" : ""}
              </option>
            ))}
          </Select>
          <p className="text-xs text-muted">
            Para esta {KIND_LABEL[kind]}
            {selected?.recommended ? (
              <span className="ml-1 inline-flex items-center gap-0.5 font-medium text-foreground">
                <Star className="size-3" /> recomendamos este:
              </span>
            ) : (
              ", recomendamos otro:"
            )}{" "}
            {reason}
          </p>
        </div>

        <div className="space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label htmlFor={`visual-${sceneNumber}`}>Qué se ve</Label>
            {textAi && (
              <Button type="submit" formAction={improveAction} size="sm" variant="secondary" disabled={improving || generating}>
                <Sparkles className="size-3.5" /> {improving ? "Mejorando..." : `Mejorar con ${textAi}`}
              </Button>
            )}
          </div>
          <Textarea
            id={`visual-${sceneNumber}`}
            name="prompt"
            rows={6}
            value={visual}
            onChange={(e) => setVisual(e.target.value)}
            required
          />
          {improveState.by && !improving && (
            <p className="text-xs text-muted">Reescrita por {improveState.by}. Revísala antes de generar.</p>
          )}
          {improveState.error && <p className="text-xs text-red-700 dark:text-red-400">{improveState.error}</p>}
        </div>

        <div className="space-y-1">
          <Label htmlFor={`narration-${sceneNumber}`}>Lo que dice la voz (vacío = sin voz)</Label>
          <Textarea id={`narration-${sceneNumber}`} name="narration" rows={2} defaultValue={defaultNarration} />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" size="sm" disabled={generating || improving}>
            <Wand2 className="size-3.5" />
            {generating ? "Enviando..." : "Generar escena"}
          </Button>
          {selected?.costUsd != null && <CostChip usd={selected.costUsd} provider="Higgsfield" />}
        </div>
        <p className="text-xs text-faint">
          Se cobra a tu cuenta de Higgsfield (las fallidas o bloqueadas no). Luego la revisamos y se arma como cualquier
          toma, con subtítulos y logo. Tarda unos minutos.
        </p>
        {genState.error && <p className="text-sm text-red-700 dark:text-red-400">{genState.error}</p>}
      </form>
    </details>
  );
}
