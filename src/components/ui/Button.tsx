import Link from "next/link";
import { cn } from "./cn";

const VARIANT_CLASSES = {
  primary:
    "bg-brand text-brand-foreground shadow-sm hover:bg-brand-hover active:translate-y-px",
  secondary:
    "border border-border bg-surface text-foreground shadow-xs hover:border-border-strong hover:bg-surface-2 active:translate-y-px",
  ghost: "text-muted hover:bg-black/[0.04] hover:text-foreground dark:hover:bg-white/[0.06]",
  destructive:
    "border border-red-200 bg-surface text-red-700 shadow-xs hover:bg-red-50 dark:border-red-900/70 dark:text-red-400 dark:hover:bg-red-950/50",
} as const;

const SIZE_CLASSES = {
  sm: "h-8 px-3 text-[13px]",
  md: "h-9 px-4 text-sm",
  lg: "h-11 px-5 text-[15px]",
} as const;

type Variant = keyof typeof VARIANT_CLASSES;
type Size = keyof typeof SIZE_CLASSES;

const BASE =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-semibold transition-all disabled:opacity-50 disabled:pointer-events-none";

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: React.ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return (
    <button
      className={cn(BASE, VARIANT_CLASSES[variant], SIZE_CLASSES[size], className)}
      {...props}
    />
  );
}

export function LinkButton({
  variant = "primary",
  size = "md",
  className,
  href,
  ...props
}: React.ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  // API routes aren't pages: next/link would try a client-side RSC fetch,
  // which fails when the route redirects off-site (e.g. Meta OAuth) and shows
  // a "Failed to fetch" error. Use a plain full-page navigation for those.
  if (typeof href === "string" && href.startsWith("/api/")) {
    return (
      <a href={href} className={cn(BASE, VARIANT_CLASSES[variant], SIZE_CLASSES[size], className)}>
        {props.children}
      </a>
    );
  }
  return (
    <Link
      href={href}
      className={cn(BASE, VARIANT_CLASSES[variant], SIZE_CLASSES[size], className)}
      {...props}
    />
  );
}
