import { useId } from "react";
import { cn } from "@/components/ui/cn";

// The MarketingAI brand. Files: public/brand/ (logo-mark.svg, logo.svg,
// logo-white.svg) and src/app/icon.svg — keep this component in step with
// logo-mark.svg. A brain (the AI that knows the business) fades into an M,
// and the M climbs like a stock chart into a growth arrow; behind it, a level
// grid and rising sales bars. Sapphire palette.
export function LogoMark({ className, title }: { className?: string; title?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      viewBox="0 0 128 128"
      className={cn("size-8 shrink-0", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <defs>
      <linearGradient id={`mai-bg-${id}`} x1="0" y1="0" x2="128" y2="128" gradientUnits="userSpaceOnUse"><stop stopColor="#395C8E"/><stop offset="1" stopColor="#1E3A8A"/></linearGradient>
      <linearGradient id={`mai-brain-${id}`} x1="6" y1="0" x2="44" y2="0" gradientUnits="userSpaceOnUse"><stop stopColor="#FFFFFF"/><stop offset=".62" stopColor="#FFFFFF"/><stop offset="1" stopColor="#FFFFFF" stopOpacity="0"/></linearGradient>
      <linearGradient id={`mai-line-${id}`} x1="30" y1="0" x2="100" y2="0" gradientUnits="userSpaceOnUse"><stop stopColor="#FFFFFF"/><stop offset=".6" stopColor="#FFFFFF"/><stop offset="1" stopColor="#C9E4FF"/></linearGradient>
      <clipPath id={`mai-tile-${id}`}><rect width="128" height="128" rx="28"/></clipPath>
      </defs>
      <rect width="128" height="128" rx="28" fill={`url(#mai-bg-${id})`}/>
      <g clipPath={`url(#mai-tile-${id})`}>
      <g fill="none" stroke="#9DCBFF" strokeOpacity=".13" strokeWidth="1">
      <path d="M0 16H128 M0 32H128 M0 48H128 M0 64H128 M0 80H128 M0 96H128 M0 112H128"/>
      <path d="M16 0V128 M32 0V128 M48 0V128 M64 0V128 M80 0V128 M96 0V128 M112 0V128"/>
      </g>
      <g fill="#9DCBFF" fillOpacity=".15">
      <rect x="10.0" y="104.0" width="11.1" height="24.0" rx="2"/>
      <rect x="26.1" y="92.0" width="11.1" height="36.0" rx="2"/>
      <rect x="42.3" y="80.0" width="11.1" height="48.0" rx="2"/>
      <rect x="58.4" y="63.0" width="11.1" height="65.0" rx="2"/>
      <rect x="74.6" y="56.0" width="11.1" height="72.0" rx="2"/>
      <rect x="90.7" y="44.0" width="11.1" height="84.0" rx="2"/>
      <rect x="106.9" y="32.0" width="11.1" height="96.0" rx="2"/>
      </g>
      </g>
      <g transform="translate(64 64) scale(.88) translate(-58 -65)">
      <path d="M42 30C36 25 26 26 23 34C15 34 10 42 13 49C6 53 6 64 12 68C7 74 9 84 16 86C16 94 23 99 30 97C33 103 40 104 44 100Z" fill={`url(#mai-brain-${id})`}/>
      <g fill="none" stroke="#2F5191" strokeWidth="3.5" strokeLinecap="round">
      <path d="M36 44C30 43 25 46 24 51"/>
      <path d="M13 60C18 59 22 62 23 66"/>
      <path d="M38 66C32 66 29 70 29 75"/>
      <path d="M17 84C22 83 26 86 27 90"/>
      </g>
      <path d="M46 101V42L68 70L81 53L88 60L102 43" fill="none" stroke={`url(#mai-line-${id})`} strokeWidth="12" strokeLinejoin="miter" strokeMiterlimit="10"/>
      <path d="M115 29V57L87 29Z" fill="#9DCBFF"/>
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
