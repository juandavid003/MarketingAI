import { cn } from "@/components/ui/cn";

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
  step,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
  step?: number;
  children: React.ReactNode;
}) {
  return (
    <>
      {active && <span className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-brisa" />}
      <Icon className={cn("size-[18px] shrink-0", active ? "text-brisa" : "text-faint group-hover:text-white")} />
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {step != null && <span className={cn("text-xs font-semibold tabular-nums", active ? "text-brisa" : "text-faint")}>{step}</span>}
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
