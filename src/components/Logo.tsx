import { useId } from "react";
import { cn } from "@/components/ui/cn";

// The MarketingAI brand. Files: public/brand/ (logo-mark.svg, logo.svg,
// logo-white.svg) — keep this component in step with logo-mark.svg. The mark
// is an M whose last stroke becomes a growth arrow, with an AI spark inside
// the M: flat, geometric, two colors of the sapphire palette.
export function LogoMark({ className, title }: { className?: string; title?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 128 128" className={cn("size-8 shrink-0", className)} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <defs>
        <linearGradient id={`mai-bg-${id}`} x1="0" y1="0" x2="128" y2="128" gradientUnits="userSpaceOnUse">
          <stop stopColor="#395C8E" />
          <stop offset="1" stopColor="#1E3A8A" />
        </linearGradient>
      </defs>
      <rect width="128" height="128" rx="28" fill={`url(#mai-bg-${id})`} />
      <g transform="translate(0 4)">
        <path d="M32 98V42L62 72L88 46" fill="none" stroke="#FFFFFF" strokeWidth="13" strokeLinejoin="miter" strokeMiterlimit="10" />
        <path d="M102 28V62L68 28Z" fill="#9DCBFF" />
        <path d="M54 20C55.4 29.4 57.4 31.4 66.8 32.8C57.4 34.2 55.4 36.2 54 45.6C52.6 36.2 50.6 34.2 41.2 32.8C50.6 31.4 52.6 29.4 54 20Z" fill="#9DCBFF" />
      </g>
    </svg>
  );
}

export function Logo({ className, markClassName, size = "md" }: { className?: string; markClassName?: string; size?: "sm" | "md" | "lg" }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark className={cn(size === "sm" ? "size-6" : size === "lg" ? "size-10" : "size-8", markClassName)} />
      <span className={cn("font-extrabold tracking-tight", size === "sm" ? "text-sm" : size === "lg" ? "text-xl" : "text-[16px]")}>
        Marketing<span className="text-brand">AI</span>
      </span>
    </span>
  );
}
