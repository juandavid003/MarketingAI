"use client";

import { useActionState } from "react";
import { saveAiSettings, type AiSettingsState } from "../actions";
import { CLAUDE_MODELS } from "@/lib/aiUsage";
import { Input, Label, Select } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";

const initialState: AiSettingsState = {};

// The business's Claude key. Verified with a free call before saving.
export default function AiSettingsForm({ businessId, model }: { businessId: string; model: string | null }) {
  const [state, formAction, pending] = useActionState(saveAiSettings.bind(null, businessId), initialState);
  const known = CLAUDE_MODELS.some((m) => m.id === model);

  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-1">
        <Label htmlFor="apiKey">API key de Claude</Label>
        <Input id="apiKey" name="apiKey" type="password" autoComplete="off" required placeholder="sk-ant-..." />
        <p className="text-xs text-muted">
          Créala en{" "}
          <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener noreferrer" className="text-brand hover:underline">
            console.anthropic.com
          </a>
          . Se guarda cifrada, nunca se vuelve a mostrar y solo se usa para este negocio. Anthropic te cobra a ti lo que
          consumas; aquí ves el estimado.
        </p>
      </div>

      <div className="space-y-1">
        <Label htmlFor="model">Modelo</Label>
        <Select id="model" name="model" defaultValue={model === CLAUDE_MODELS[0].id ? "" : (model ?? "")}>
          <option value="">{CLAUDE_MODELS[0].label}</option>
          {CLAUDE_MODELS.slice(1).map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
          {model && !known && <option value={model}>{model}</option>}
        </Select>
      </div>

      {state.error && <Notice tone="danger">{state.error}</Notice>}
      {state.success && <Notice tone="success">Key verificada y guardada.</Notice>}
      {state.warning && <Notice tone="warning">{state.warning}</Notice>}

      <Button type="submit" disabled={pending}>
        {pending ? "Verificando..." : "Guardar key de Claude"}
      </Button>
    </form>
  );
}
