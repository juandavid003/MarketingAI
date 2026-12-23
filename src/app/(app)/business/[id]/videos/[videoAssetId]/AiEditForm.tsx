"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Wand2 } from "lucide-react";
import { startAiVideoEdit, type AiEditState } from "../../video-actions";
import { Button } from "@/components/ui/Button";
import { useCostInUsd } from "@/components/ui/CostUnit";
import { Select, Textarea, Label } from "@/components/ui/Field";

export type EditPlatformChoice = { id: string; label: string; range: string };

// "Editar con IA": Claude edits it for the chosen network, optionally
// following what the owner wants to emphasize.
export function AiEditForm({
  businessId,
  videoAssetId,
  hasClaude,
  platforms,
  defaultPlatform,
  busy,
}: {
  businessId: string;
  videoAssetId: string;
  hasClaude: boolean;
  platforms: EditPlatformChoice[];
  defaultPlatform: string;
  busy: boolean;
}) {
  const inUsd = useCostInUsd();
  const [state, action, pending] = useActionState(
    startAiVideoEdit.bind(null, businessId, videoAssetId),
    {} as AiEditState
  );
  const [platformId, setPlatformId] = useState(defaultPlatform);
  const platform = platforms.find((p) => p.id === platformId);

  if (!hasClaude) {
    return (
      <p className="text-sm text-muted">
        Te quedaste sin créditos para editar con IA.{" "}
        <Link href={`/business/${businessId}/billing#creditos`} className="text-brand hover:underline">
          Recargar →
        </Link>
      </p>
    );
  }

  return (
    <form action={action} className="space-y-3 text-sm">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="edit-platform">Para publicar en</Label>
          <Select id="edit-platform" name="platform" value={platformId} onChange={(e) => setPlatformId(e.target.value)}>
            {platforms.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <p className="text-xs text-muted">
        Claude mira el video y elige los mejores momentos. {platform && `Duración ideal en ${platform.label}: ${platform.range}.`}
      </p>

      <div className="space-y-1">
        <Label htmlFor="edit-instructions">Indicaciones (opcional)</Label>
        <Textarea
          id="edit-instructions"
          name="instructions"
          rows={2}
          maxLength={1000}
          placeholder="Ej.: enfócate en la promoción de 2x1, empieza con la pregunta, tono divertido"
        />
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="removeSilences" defaultChecked className="size-4" /> Quitar pausas y silencios
      </label>

      <p className="text-xs text-muted">
        La IA elige los mejores momentos (puede poner la frase más fuerte al inicio), agrega el gancho y el CTA en
        pantalla, subtítulos (si escribiste lo que se dice) y tu logo, y escribe el texto de la publicación. Se crea una
        versión nueva; las anteriores se conservan.{inUsd ? "" : " Se descuenta de tus créditos."}
      </p>
      <Button type="submit" size="sm" disabled={pending || busy}>
        <Wand2 className="size-3.5" />
        {pending ? "Enviando..." : busy ? "Edición en curso..." : "Editar con IA"}
      </Button>
      {state.error && <p className="text-sm text-red-700 dark:text-red-400">{state.error}</p>}
    </form>
  );
}
