"use client";

import { useActionState, useState } from "react";
import { CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import type { AiSettingsState } from "../actions";
import { Input } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";

// One object for every render: a new {} each time never equals `seen` when
// rendering on the server, and the page fails with "Too many re-renders".
const INITIAL: AiSettingsState = {};

// One key, one field, one button: paste it, we check it with a free call
// and save it encrypted. Connected → a status row with "Cambiar" / "Quitar".
export function KeyConnect({
  saveAction,
  clearAction,
  connected,
  suffix,
  placeholder,
  getKeyUrl,
  getKeyLabel,
  hint,
  note = "Se guarda cifrada, nunca se vuelve a mostrar y solo se usa para este negocio.",
}: {
  saveAction: (prev: AiSettingsState, formData: FormData) => Promise<AiSettingsState>;
  clearAction?: () => Promise<void>;
  connected: boolean;
  suffix: string | null; // last characters of the saved key
  placeholder: string;
  getKeyUrl: string;
  getKeyLabel: string;
  hint: string;
  note?: string;
}) {
  const [state, formAction, pending] = useActionState(saveAction, INITIAL);
  const [editing, setEditing] = useState(false);
  // A successful save closes the editor (the page then shows "Conectado").
  const [seen, setSeen] = useState<AiSettingsState>(INITIAL);
  if (state !== seen) {
    setSeen(state);
    if (state.success) setEditing(false);
  }

  if (connected && !editing) {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
          <p className="flex items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="size-4" />
            Conectado
            {suffix && <span className="font-mono text-xs font-normal text-emerald-700/80 dark:text-emerald-400/80">···{suffix}</span>}
          </p>
          <div className="flex items-center gap-1.5">
            <Button type="button" size="sm" variant="secondary" onClick={() => setEditing(true)}>
              Cambiar key
            </Button>
            {clearAction && (
              <form action={clearAction}>
                <Button type="submit" size="sm" variant="ghost">
                  Quitar
                </Button>
              </form>
            )}
          </div>
        </div>
        {state.warning && <Notice tone="warning">{state.warning}</Notice>}
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-3">
      <ol className="space-y-1 text-sm text-muted">
        <li>
          <span className="font-semibold text-foreground">1.</span> Crea una key en{" "}
          <a href={getKeyUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand hover:underline">
            {getKeyLabel}
          </a>
        </li>
        <li>
          <span className="font-semibold text-foreground">2.</span> {hint}
        </li>
      </ol>
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <KeyRound className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
          <Input
            name="key"
            type="password"
            autoComplete="off"
            spellCheck={false}
            required
            placeholder={placeholder}
            className="pl-9 font-mono"
          />
        </div>
        <Button type="submit" disabled={pending} className="sm:w-36">
          {pending ? <Loader2 className="size-4 animate-spin" /> : null}
          {pending ? "Verificando" : connected ? "Guardar" : "Conectar"}
        </Button>
        {connected && (
          <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
            Cancelar
          </Button>
        )}
      </div>
      <p className="text-xs text-faint">{note}</p>
      {state.error && <Notice tone="danger">{state.error}</Notice>}
    </form>
  );
}
