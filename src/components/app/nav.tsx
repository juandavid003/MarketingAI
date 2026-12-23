import { Plus } from "lucide-react";
import { cn } from "@/components/ui/cn";
import type { ModuleDef } from "@/components/business/modules";

// Looks of the app's frame, shared by the real sidebar and tabs (AppShell)
// and by the product window on the landing page (landing/AppWindow.tsx).

export function navItemClass(active: boolean): string {
  return cn(
    "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
    active ? "bg-white/10 text-white" : "text-muted hover:bg-white/5 hover:text-white"
  );
}

export function NavItemBody({
  icon: Icon,
  active,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <>
      {active && <span className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-brisa" />}
      <Icon className={cn("size-[18px] shrink-0", active ? "text-brisa" : "text-faint group-hover:text-white")} />
      <span className="min-w-0 flex-1 truncate">{children}</span>
    </>
  );
}

// A step of the flow in the menu: its number, joined to the next by a line.
export function StepItemBody({ mod, active, last }: { mod: ModuleDef; active: boolean; last: boolean }) {
  return (
    <>
      {!last && <span aria-hidden className="absolute top-[42px] bottom-[-10px] left-[26px] w-px bg-border-strong" />}
      <span
        className={cn(
          "relative grid size-7 shrink-0 place-items-center rounded-full text-[13px] font-extrabold tabular-nums transition-colors",
          active ? "bg-brisa text-noche" : "bg-surface-2 text-brisa ring-1 ring-border-strong ring-inset group-hover:bg-white/10"
        )}
      >
        {mod.step}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{mod.label}</span>
        <span className="block truncate text-xs font-normal text-faint">{mod.hint}</span>
      </span>
    </>
  );
}

export const createButtonClass =
  "flex w-full items-center justify-center gap-2 rounded-xl bg-brisa px-4 py-2.5 text-sm font-bold text-noche transition-colors hover:bg-white";

export function CreateButtonBody({ open = false }: { open?: boolean }) {
  return (
    <>
      <Plus className={cn("size-[18px] transition-transform", open && "rotate-45")} /> Crear
    </>
  );
}

export function tabClass(active: boolean): string {
  return cn(
    "relative shrink-0 px-3 py-4 text-sm font-semibold transition-colors",
    active
      ? "text-foreground after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-brand"
      : "text-muted hover:text-foreground"
  );
}

export function BusinessBadge({ name }: { name: string }) {
  return (
    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brisa text-sm font-extrabold text-noche">
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
