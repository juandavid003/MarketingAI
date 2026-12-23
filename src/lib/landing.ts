// The landing page's arithmetic and text rules. Pure (no I/O), unit-tested in
// tests/landing.test.ts; the components in app/(marketing)/landing draw it.

import { planReels, reelsFor, type CreditPack } from "@/lib/plan";

// ---------------------------------------------------------------------------
// Hero: a piece of content before and after
// ---------------------------------------------------------------------------

export type Goal = "vender" | "reservar" | "visitar";

export const GOALS: { id: Goal; label: string }[] = [
  { id: "vender", label: "Vender más" },
  { id: "reservar", label: "Llenar mi agenda" },
  { id: "visitar", label: "Traer gente al local" },
];

export type Preview = {
  today: string; // the improvised post
  scenes: string[]; // on-screen text of the reel, one per scene
  caption: string;
  when: string;
  action: string;
};

// Free text goes in as typed, so the templates never need to agree with it in
// gender or number.
export function previewFor(typed: string, goal: Goal): Preview {
  const product = typed.replace(/\s+/g, " ").trim().slice(0, 40) || "tu producto";
  const title = product.charAt(0).toUpperCase() + product.slice(1);
  const today = `${title} disponible. Info al inbox.`;
  if (goal === "reservar") {
    return {
      today,
      scenes: ["¿Lo dejas siempre para después?", title, "Quedan turnos esta semana", "Reserva en 1 minuto"],
      caption: `${title}, sin esperas y a la hora que te queda bien. Elige tu turno en el enlace.`,
      when: "Martes, 7:30 pm",
      action: "Reservar turno",
    };
  }
  if (goal === "visitar") {
    return {
      today,
      scenes: ["Estás más cerca de lo que crees", title, "Así se vive en el local", "Te esperamos hoy"],
      caption: `${title} te espera a la vuelta de la esquina. Guarda esta publicación y ven esta semana.`,
      when: "Jueves, 12:00 pm",
      action: "Cómo llegar",
    };
  }
  return {
    today,
    scenes: ["Espera, mira esto primero", title, "Así lo preparamos para ti", "Pide hoy por WhatsApp"],
    caption: `${title}: míralo de cerca y decide. Escríbenos y te lo dejamos listo hoy.`,
    when: "Viernes, 6:00 pm",
    action: "Pedir por WhatsApp",
  };
}

// ---------------------------------------------------------------------------
// Impact calculator: every assumption is the visitor's
// ---------------------------------------------------------------------------

export type ImpactInput = {
  visits: number; // people a month who see the business online
  contactPct: number; // of 100 visits, how many write
  closePct: number; // of 100 who write, how many buy
  ticket: number; // US$ per sale
  liftPct: number; // how much more reach the visitor assumes
};

export type Impact = {
  salesNow: number;
  revenueNow: number;
  extraSales: number;
  extraRevenue: number;
  net: number; // extra revenue minus the plan
  perDollar: number; // extra revenue per US$1 of plan
  breakEvenSales: number; // extra sales that cover the plan
};

export function visitsFromBudget(budget: number, costPerVisit: number): number {
  return costPerVisit > 0 ? Math.round(budget / costPerVisit) : 0;
}

export function impact(i: ImpactInput, planPrice: number): Impact {
  const salesNow = i.visits * (i.contactPct / 100) * (i.closePct / 100);
  const extraSales = salesNow * (i.liftPct / 100);
  const extraRevenue = extraSales * i.ticket;
  return {
    salesNow,
    revenueNow: salesNow * i.ticket,
    extraSales,
    extraRevenue,
    net: extraRevenue - planPrice,
    perDollar: planPrice > 0 ? extraRevenue / planPrice : 0,
    breakEvenSales: i.ticket > 0 ? Math.ceil(planPrice / i.ticket) : 0,
  };
}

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
