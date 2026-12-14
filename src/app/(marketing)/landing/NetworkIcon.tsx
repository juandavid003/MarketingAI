// Simple network glyphs for the landing page (lucide has no brand icons).
export type Network = "instagram" | "facebook" | "tiktok" | "youtube" | "whatsapp";

export const NETWORK_NAME: Record<Network, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  youtube: "YouTube Shorts",
  whatsapp: "WhatsApp",
};

const TILE: Record<Network, string> = {
  instagram: "bg-gradient-to-br from-amber-400 via-pink-500 to-purple-600 text-white",
  facebook: "bg-[#1877F2] text-white",
  tiktok: "bg-black text-white ring-1 ring-white/10",
  youtube: "bg-[#FF0033] text-white",
  whatsapp: "bg-[#25D366] text-white",
};

function Glyph({ network }: { network: Network }) {
  switch (network) {
    case "instagram":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-[60%]">
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "facebook":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className="size-[60%]">
          <path d="M14 8h3V4h-3c-2.8 0-5 2.2-5 5v2H7v4h2v7h4v-7h3l1-4h-4V9c0-.6.4-1 1-1z" />
        </svg>
      );
    case "tiktok":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className="size-[60%]">
          <path d="M16.5 3c.4 2.3 1.9 3.9 4.2 4.1v3.3c-1.5 0-2.9-.4-4.1-1.1v6.2c0 3.6-2.8 6.1-6 6.1-3.3 0-5.9-2.6-5.9-5.9 0-3.5 3-6.2 6.6-5.8v3.4c-1.6-.4-3.2.8-3.2 2.4 0 1.4 1.1 2.5 2.5 2.5 1.5 0 2.6-1.1 2.6-2.7V3h3.3z" />
        </svg>
      );
    case "youtube":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className="size-[60%]">
          <path d="M9 7.5v9l7.5-4.5z" />
        </svg>
      );
    case "whatsapp":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" className="size-[60%]">
          <path d="M4 20l1.3-3.9A8 8 0 1 1 8 18.8z" />
          <path d="M9.5 9.5c.3 1.8 2.2 3.8 4 4.2l1-1 1.5.8c-.3 1.2-1.3 1.7-2.4 1.5-2.6-.5-5-2.9-5.5-5.5-.2-1.1.3-2.1 1.5-2.4l.8 1.5z" fill="currentColor" stroke="none" />
        </svg>
      );
  }
}

export function NetworkIcon({ network, className = "size-8" }: { network: Network; className?: string }) {
  return (
    <span className={`grid shrink-0 place-items-center rounded-lg ${TILE[network]} ${className}`} aria-label={NETWORK_NAME[network]} role="img">
      <Glyph network={network} />
    </span>
  );
}
