import { useId } from "react";
import { cn } from "@/components/ui/cn";

// The MarketingAI brand. Files: public/brand/ (logo-mark.svg, logo.svg,
// logo-white.svg) — keep this component in step with logo-mark.svg. The
// mark is the monthly loop (learn, plan, produce, then the publish arrow
// pointing up) around rising bars, with an AI spark: a system that keeps the
// business's marketing running and growing, not a one-off video generator.
export function LogoMark({ className, title }: { className?: string; title?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 128 128" className={cn("size-8 shrink-0", className)} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <defs>
      <linearGradient id={`mai-bg-${id}`} x1="10" y1="6" x2="118" y2="124" gradientUnits="userSpaceOnUse">
      <stop stopColor="#4F46E5"/>
      <stop offset=".55" stopColor="#6D3AED"/>
      <stop offset="1" stopColor="#9333EA"/>
      </linearGradient>
      <radialGradient id={`mai-shine-${id}`} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(30 18) rotate(50) scale(96 80)">
      <stop stopColor="#fff" stopOpacity=".38"/>
      <stop offset=".6" stopColor="#fff" stopOpacity="0"/>
      </radialGradient>
      <linearGradient id={`mai-ring-${id}`} x1="64" y1="104" x2="64" y2="26" gradientUnits="userSpaceOnUse">
      <stop stopColor="#fff" stopOpacity=".55"/>
      <stop offset="1" stopColor="#fff"/>
      </linearGradient>
      <linearGradient id={`mai-bar-${id}`} x1="0" y1="48" x2="0" y2="88" gradientUnits="userSpaceOnUse">
      <stop stopColor="#fff"/>
      <stop offset="1" stopColor="#E0E7FF"/>
      </linearGradient>
      <filter id={`mai-soft-${id}`} x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="2" stdDeviation="2.2" floodColor="#1E1B4B" floodOpacity=".35"/>
      </filter>
      </defs>
      <rect width="128" height="128" rx="32" fill={`url(#mai-bg-${id})`}/>
      <rect width="128" height="128" rx="32" fill={`url(#mai-shine-${id})`}/>
      <rect x="1.5" y="1.5" width="125" height="125" rx="30.5" fill="none" stroke="#fff" strokeOpacity=".14" strokeWidth="3"/>
      <g filter={`url(#mai-soft-${id})`}>
      <path d="M97.8 78.3A36 36 0 1 1 73.3 31.2" fill="none" stroke={`url(#mai-ring-${id})`} strokeWidth="9" strokeLinecap="round"/>
      <path d="M60.8 39.3L77.2 32.3L66.5 18" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="42" y="68" width="11" height="18" rx="5.5" fill={`url(#mai-bar-${id})`} fillOpacity=".72"/>
      <rect x="58.5" y="59" width="11" height="27" rx="5.5" fill={`url(#mai-bar-${id})`} fillOpacity=".86"/>
      <rect x="75" y="50" width="11" height="36" rx="5.5" fill={`url(#mai-bar-${id})`}/>
      </g>
      <g stroke="#5A3DE8" strokeWidth="3">
      <circle cx="32.8" cy="48" r="5" fill="#E0E7FF"/>
      <circle cx="40.9" cy="93.6" r="5" fill="#E0E7FF"/>
      <circle cx="97.8" cy="78.3" r="7.5" fill="#A5F3FC"/>
      </g>
      <path d="M22 13C23.2 19.4 25.6 21.8 32 23C25.6 24.2 23.2 26.6 22 33C20.8 26.6 18.4 24.2 12 23C18.4 21.8 20.8 19.4 22 13Z" fill="#fff"/>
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
