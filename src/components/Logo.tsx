import { useId } from "react";
import { cn } from "@/components/ui/cn";

// The MarketingAI brand. Files: public/brand/ (logo-mark.svg, logo.svg,
// logo-white.svg). The mark is a weekly loop — plan, produce, publish,
// learn — around rising bars: a system that keeps the business's marketing
// running and growing, not a one-off video generator.
export function LogoMark({ className, title }: { className?: string; title?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 64 64" className={cn("size-8 shrink-0", className)} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <defs>
        <linearGradient id={`mai-${id}`} x1="6" y1="4" x2="58" y2="62" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4F46E5" />
          <stop offset="1" stopColor="#7C3AED" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#mai-${id})`} />
      <path d="M48.9 39.2A18 18 0 1 1 36.7 15.6" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M30.6 21L39.2 16.2L33.4 8.4" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="21.5" y="35" width="5.5" height="9" rx="2.75" fill="#fff" fillOpacity=".7" />
      <rect x="29.25" y="30.5" width="5.5" height="13.5" rx="2.75" fill="#fff" fillOpacity=".85" />
      <rect x="37" y="26" width="5.5" height="18" rx="2.75" fill="#fff" />
      <circle cx="48.9" cy="39.2" r="3.4" fill="#C7D2FE" />
    </svg>
  );
}

export function Logo({ className, markClassName, size = "md" }: { className?: string; markClassName?: string; size?: "sm" | "md" | "lg" }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark className={cn(size === "sm" ? "size-6" : size === "lg" ? "size-10" : "size-8", markClassName)} />
      <span className={cn("font-extrabold tracking-tight", size === "sm" ? "text-sm" : size === "lg" ? "text-xl" : "text-[16px]")}>
        Marketing<span className="text-gradient">AI</span>
      </span>
    </span>
  );
}
