// The landing page's arithmetic and text rules. Pure (no I/O), unit-tested in
// tests/landing.test.ts; the components in app/(marketing)/landing draw it.

import { planReels, reelsFor, type CreditPack } from "@/lib/plan";

// ---------------------------------------------------------------------------
// Price: the plan plus the cheapest packs for the videos wanted
// ---------------------------------------------------------------------------

export type Order = { totalCents: number; packs: { pack: CreditPack; count: number }[]; videos: number };

export function orderFor(videos: number, plan: { priceCents: number; creditsUsd: number }, packs: CreditPack[]): Order {
  const included = planReels(plan.creditsUsd);
  const missing = Math.max(0, videos - included);
  // Cheapest way to reach each number of extra videos, up to the missing ones.
  const best: { cents: number; ids: string[] }[] = [{ cents: 0, ids: [] }];
  for (let n = 1; n <= missing; n++) {
    for (const p of packs) {
      const gives = reelsFor(p.creditsUsd);
      if (gives < 1) continue;
      const from = best[Math.max(0, n - gives)];
      if (from && (!best[n] || from.cents + p.priceCents < best[n].cents)) {
        best[n] = { cents: from.cents + p.priceCents, ids: [...from.ids, p.id] };
      }
    }
  }
  const ids = best[missing]?.ids ?? [];
  const chosen = packs.map((pack) => ({ pack, count: ids.filter((id) => id === pack.id).length })).filter((x) => x.count > 0);
  return {
    totalCents: plan.priceCents + chosen.reduce((sum, x) => sum + x.pack.priceCents * x.count, 0),
    packs: chosen,
    videos: included + chosen.reduce((sum, x) => sum + reelsFor(x.pack.creditsUsd) * x.count, 0),
  };
}

// ---------------------------------------------------------------------------
// The explainer video (set in /admin)
// ---------------------------------------------------------------------------

export type LandingVideo = { kind: "youtube"; id: string } | { kind: "file"; src: string };

// A YouTube link (public or unlisted) or a direct .mp4/.webm over https.
export function parseLandingVideo(raw: string | null | undefined): LandingVideo | null {
  const text = raw?.trim();
  if (!text) return null;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.replace(/^(www|m)\./, "");
  if (host === "youtu.be" || host === "youtube.com" || host === "youtube-nocookie.com") {
    const path = url.pathname.split("/").filter(Boolean);
    const id = host === "youtu.be" ? path[0] : (url.searchParams.get("v") ?? (["shorts", "embed", "live"].includes(path[0]) ? path[1] : null));
    return id && /^[\w-]{11}$/.test(id) ? { kind: "youtube", id } : null;
  }
  return /\.(mp4|webm)$/i.test(url.pathname) ? { kind: "file", src: url.href } : null;
}
