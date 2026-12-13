import { cn } from "./cn";

const TONE_CLASSES = {
  neutral: "bg-black/[0.04] text-muted ring-black/[0.06] dark:bg-white/[0.06] dark:ring-white/10",
  success: "bg-emerald-50 text-emerald-700 ring-emerald-600/15 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-400/20",
  warning: "bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-400/20",
  danger: "bg-red-50 text-red-700 ring-red-600/15 dark:bg-red-950/50 dark:text-red-300 dark:ring-red-400/20",
  brand: "bg-brand-soft text-brand ring-brand/15",
} as const;

export function Badge({
  tone = "neutral",
  className,
  ...props
}: React.ComponentProps<"span"> & { tone?: keyof typeof TONE_CLASSES }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset",
        TONE_CLASSES[tone],
        className
      )}
      {...props}
    />
  );
}
