"use client";

import { useRef } from "react";
import { useFormStatus } from "react-dom";
import { AlertTriangle } from "lucide-react";

// A destructive action behind a real confirmation dialog: the trigger opens
// it, "Cancelar" closes it, and only the confirm button submits `action`.
export function ConfirmDialog({
  action,
  trigger,
  title,
  description,
  items,
  confirmLabel,
  triggerClassName,
}: {
  action: () => Promise<void>;
  trigger: React.ReactNode;
  title: string;
  description: React.ReactNode;
  items?: string[];
  confirmLabel: string;
  triggerClassName?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className={triggerClassName} onClick={() => ref.current?.showModal()}>
        {trigger}
      </button>
      <dialog
        ref={ref}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-border bg-surface p-0 text-foreground shadow-2xl backdrop:bg-[#0b1a33]/60 backdrop:backdrop-blur-sm"
        onClick={(e) => {
          if (e.target === ref.current) ref.current?.close();
        }}
      >
        <div className="p-6">
          <div className="flex size-11 items-center justify-center rounded-full bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400">
            <AlertTriangle className="size-5" />
          </div>
          <h2 className="mt-4 text-lg font-semibold">{title}</h2>
          <div className="mt-2 text-sm text-muted">{description}</div>
          {items && items.length > 0 && (
            <ul className="mt-3 space-y-1.5 rounded-lg bg-surface-2 p-3 text-sm">
              {items.map((item) => (
                <li key={item} className="flex gap-2">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-red-500" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-sm font-medium text-red-700 dark:text-red-400">Esta acción no se puede deshacer.</p>
        </div>
        <form action={action} className="flex justify-end gap-2 border-t border-border bg-surface-2/60 px-6 py-4">
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="inline-flex h-9 items-center rounded-lg border border-border bg-surface px-4 text-sm font-semibold hover:bg-surface-2"
          >
            Cancelar
          </button>
          <ConfirmButton label={confirmLabel} />
        </form>
      </dialog>
    </>
  );
}

function ConfirmButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex h-9 items-center rounded-lg bg-red-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-red-700 disabled:opacity-60"
    >
      {pending ? "Eliminando…" : label}
    </button>
  );
}
