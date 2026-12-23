import { cn } from "./cn";

// A padding in className replaces the default one.
export const ownPadding = (className?: string) => /(^|\s)p-\d/.test(className ?? "");

export function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("rounded-xl border border-border bg-surface shadow-xs", !ownPadding(className) && "p-5", className)}
      {...props}
    />
  );
}

// Title row for a card: icon tile, title, optional hint and actions.
export function CardHeader({
  icon: Icon,
  title,
  description,
  actions,
  className,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-3", className)}>
      <div className="flex min-w-0 items-start gap-3">
        {Icon && (
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
            <Icon className="size-[18px]" />
          </span>
        )}
        <div className="min-w-0">
          <p className="font-semibold tracking-tight">{title}</p>
          {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
