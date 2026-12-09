// One campaign through the four stages of the marketing cycle:
//   created → content produced → published → clicks → leads → won.
// The funnel says where a campaign is and what the next step is, so the
// owner never wonders "¿y ahora qué?". Pure: unit-tested.

export type CampaignFunnel = {
  pieces: number; // scripts / content pieces made from the campaign
  planned: number; // calendar items
  published: number; // calendar items published + posts published from the campaign
  links: number; // tracked links (WhatsApp, forms, bookings, sales pages)
  clicks: number;
  leads: number;
  won: number;
  value: number; // sum of won leads' value
};

export type FunnelStep = {
  stage: 1 | 2 | 3 | 4;
  label: string;
  next: string;
  href: string; // relative to /business/[id]
};

export function funnelStep(f: CampaignFunnel, campaignId: string): FunnelStep {
  if (f.pieces === 0) {
    return { stage: 2, label: "Por producir", next: "Genera el guion de una de sus piezas.", href: `campaigns/${campaignId}` };
  }
  if (f.links === 0) {
    return {
      stage: 3,
      label: "Sin enlace de captación",
      next: "Crea un enlace a WhatsApp o tu formulario para medir quién llega por esta campaña.",
      href: "links",
    };
  }
  if (f.published === 0) {
    return { stage: 3, label: "Lista para publicar", next: "Prográmala en el calendario de cada red.", href: "calendar" };
  }
  if (f.leads === 0) {
    return {
      stage: 4,
      label: "Publicada, sin consultas aún",
      next: f.clicks > 0 ? "Hay clics pero no consultas: revisa la oferta y el mensaje de WhatsApp." : "Registra las consultas que lleguen para saber qué funciona.",
      href: f.clicks > 0 ? "results" : "leads",
    };
  }
  return {
    stage: 4,
    label: f.won > 0 ? "Generando ventas" : "Generando consultas",
    next: "Mira qué pieza y qué red trajeron más consultas y repite ese enfoque.",
    href: "results",
  };
}

// Of every 100 clicks, how many became a lead; null without clicks.
export function conversionRate(clicks: number, leads: number): number | null {
  if (clicks <= 0) return null;
  return Math.round((leads / clicks) * 1000) / 10;
}

// Goals the owner can pick instead of typing ("¿Qué quieres conseguir esta
// semana?"). Products from the profile make them concrete.
export function goalSuggestions(products: string[]): string[] {
  const first = products.find((p) => p.trim());
  return [
    first ? `Vender más ${first} esta semana` : "Vender más de mi producto estrella esta semana",
    "Promocionar un producto o servicio nuevo",
    "Conseguir más visitas al local",
    "Aumentar los pedidos por WhatsApp",
    "Llenar las reservas o citas de la próxima semana",
  ];
}
