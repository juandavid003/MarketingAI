"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CalendarPlus, Link2, PenLine, Plus, Target, Upload, UserPlus } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { CreateButtonBody, createButtonClass } from "./nav";

const OPTIONS = [
  { icon: Target, label: "Campaña", hint: "Desde un objetivo", path: "campaigns" },
  { icon: PenLine, label: "Guion", hint: "La IA lo escribe", path: "copywriter?new=1" },
  { icon: Upload, label: "Video", hint: "Sube el tuyo", path: "videos/upload" },
  { icon: CalendarPlus, label: "Publicación", hint: "Ponle día y hora", path: "calendar?new=1" },
  { icon: Link2, label: "Enlace medible", hint: "A WhatsApp o tu web", path: "links" },
  { icon: UserPlus, label: "Consulta", hint: "Alguien te escribió", path: "leads?new=1" },
];

// Everything that can be made, one click away from any page.
export function CreateMenu({ businessId, compact = false }: { businessId: string; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("focusin", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("focusin", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-label={compact ? "Crear" : undefined}
        onClick={() => setOpen((v) => !v)}
        className={compact ? "grid size-9 place-items-center rounded-lg bg-brand text-brand-foreground" : createButtonClass}
      >
        {compact ? <Plus className={cn("size-5 transition-transform", open && "rotate-45")} /> : <CreateButtonBody open={open} />}
      </button>
      {open && (
        <ul
          className={cn(
            "animate-pop absolute z-30 mt-2 rounded-xl border border-border-strong bg-surface-2 p-1.5 shadow-lg",
            compact ? "right-0 w-64" : "inset-x-0"
          )}
        >
          {OPTIONS.map(({ icon: Icon, label, hint, path }) => (
            <li key={label}>
              <Link href={`/business/${businessId}/${path}`} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-lg px-2.5 py-2 hover:bg-brand-soft">
                <Icon className="size-[18px] shrink-0 text-brand" />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{label}</span>
                  <span className="block truncate text-xs text-muted">{hint}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
