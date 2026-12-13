"use client";

import { useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Check, Loader2, Star } from "lucide-react";

export type ModelOption = {
  id: string;
  title: string;
  tagline: string;
  description: string;
  facts: string[]; // short price / spec lines
  quality: number; // 1-5, for social media
  recommended?: boolean;
};

// Model choice as cards: click one and it's saved (no extra button). The
// recommended card is marked; each shows what it's good for and its price.
export function ModelPicker({
  action,
  options,
  value,
  columns = 3,
}: {
  action: (formData: FormData) => Promise<void>;
  options: ModelOption[];
  value: string;
  columns?: 2 | 3;
}) {
  const form = useRef<HTMLFormElement>(null);
  const [selected, setSelected] = useState(value);
  // The saved value moves when the server answers; follow it.
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    setSelected(value);
  }

  return (
    <form ref={form} action={action}>
      <fieldset className={`grid gap-3 sm:grid-cols-2 ${columns === 3 ? "lg:grid-cols-3" : ""}`}>
        {options.map((o) => {
          const active = selected === o.id;
          return (
            <label
              key={o.id}
              className={`relative flex cursor-pointer flex-col rounded-xl border bg-surface p-4 shadow-xs transition-all hover:border-border-strong hover:shadow-sm ${
                active ? "border-brand ring-4 ring-brand/10" : "border-border"
              }`}
            >
              <input
                type="radio"
                name="model"
                value={o.id}
                checked={active}
                onChange={() => {
                  setSelected(o.id);
                  // Save right away.
                  queueMicrotask(() => form.current?.requestSubmit());
                }}
                className="sr-only"
              />
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold tracking-tight">{o.title}</p>
                  <p className="text-xs font-medium text-brand">{o.tagline}</p>
                </div>
                <span
                  className={`grid size-5 shrink-0 place-items-center rounded-full border ${
                    active ? "border-brand bg-brand text-brand-foreground" : "border-border-strong"
                  }`}
                >
                  {active && <Check className="size-3" />}
                </span>
              </div>
              {o.recommended && (
                <span className="brand-gradient absolute -top-2.5 left-4 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold text-white shadow-sm">
                  <Star className="size-3" /> Recomendado
                </span>
              )}
              <p className="mt-2 flex-1 text-[13px] leading-relaxed text-muted">{o.description}</p>
              <div className="mt-3 flex items-center gap-0.5" aria-label={`Calidad ${o.quality} de 5`}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <span key={n} className={`h-1 w-5 rounded-full ${n <= o.quality ? "brand-gradient" : "bg-black/[0.07] dark:bg-white/10"}`} />
                ))}
                <span className="ml-2 text-[11px] text-faint">calidad en redes</span>
              </div>
              <ul className="mt-3 space-y-0.5 border-t border-border pt-2.5 text-xs">
                {o.facts.map((f) => (
                  <li key={f} className="tabular-nums text-muted">
                    {f}
                  </li>
                ))}
              </ul>
            </label>
          );
        })}
      </fieldset>
      <Saving />
    </form>
  );
}

function Saving() {
  const { pending } = useFormStatus();
  return (
    <p className="mt-2 h-4 text-xs text-muted" aria-live="polite">
      {pending && (
        <span className="inline-flex items-center gap-1">
          <Loader2 className="size-3 animate-spin" /> Guardando…
        </span>
      )}
    </p>
  );
}
