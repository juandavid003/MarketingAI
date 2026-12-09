import {
  LayoutDashboard,
  Radar,
  Clapperboard,
  Send,
  TrendingUp,
  Building2,
  type LucideIcon,
} from "lucide-react";

// The app follows the marketing cycle of the business, in four stages, always
// inside the business selected in the sidebar. A stage groups its pages as
// tabs, so the sidebar stays short and each job has one home:
//
//   1 Detectar oportunidades → oportunidades, competencia       (what to sell, what to say)
//   2 Crear campañas         → campañas, guiones, creativos, videos (make it)
//   3 Distribuir y captar    → calendario, publicaciones, enlaces y WhatsApp, leads
//   4 Aprender y optimizar   → resultados, asistente            (what worked, what next)
//   Negocio                  → perfil, claves y consumo, conexiones, equipo
//
// Each tab owns a route under /business/[id]/<path>; `owns` lists the other
// first segments that belong to it (detail pages). URLs never changed when
// modules were regrouped, so old links keep working.

export type TabDef = {
  key: string;
  label: string;
  path: string; // "" = the business overview
  owns?: string[];
  ownerOnly?: boolean; // hidden for managers (lib/access.ts)
};

export type ModuleDef = {
  key: string;
  label: string;
  step?: number; // position in the marketing cycle (1-4)
  icon: LucideIcon;
  description: string;
  tabs: TabDef[];
};

export const OVERVIEW: ModuleDef = {
  key: "overview",
  label: "Resumen",
  icon: LayoutDashboard,
  description: "¿Qué quieres conseguir esta semana? Estado del ciclo y próximos pasos.",
  tabs: [{ key: "overview", label: "Resumen", path: "" }],
};

export const MODULE_GROUPS: { label: string; modules: ModuleDef[] }[] = [
  {
    label: "Ciclo de marketing",
    modules: [
      {
        key: "opportunities",
        step: 1,
        label: "Detectar oportunidades",
        icon: Radar,
        description: "Qué vender, qué promoción lanzar y qué comunicar: fechas que vienen, tus datos y lo que le funciona a tu competencia.",
        tabs: [
          { key: "ideas", label: "Oportunidades", path: "ideas" },
          { key: "competitors", label: "Competencia", path: "competitors" },
        ],
      },
      {
        key: "create",
        step: 2,
        label: "Crear campañas",
        icon: Clapperboard,
        description: "Campañas desde un objetivo, guiones por escenas, videos grabados o generados con IA y creativos para cada público.",
        tabs: [
          { key: "campaigns", label: "Campañas", path: "campaigns" },
          { key: "copywriter", label: "Guiones", path: "copywriter", owns: ["pieces"] },
          { key: "distribution", label: "Creativos", path: "distribution" },
          { key: "videos", label: "Videos", path: "videos" },
        ],
      },
      {
        key: "distribute",
        step: 3,
        label: "Distribuir y captar",
        icon: Send,
        description: "Publica en cada red y lleva a la gente a WhatsApp, formularios o reservas con enlaces medibles.",
        tabs: [
          { key: "calendar", label: "Calendario", path: "calendar" },
          { key: "publishing", label: "Publicaciones", path: "publishing" },
          { key: "links", label: "Enlaces y WhatsApp", path: "links" },
          { key: "leads", label: "Leads", path: "leads" },
        ],
      },
      {
        key: "learn",
        step: 4,
        label: "Aprender y optimizar",
        icon: TrendingUp,
        description: "Qué campañas traen consultas, reservas y ventas, y qué hacer después; el asistente responde con tus datos.",
        tabs: [
          { key: "results", label: "Resultados", path: "results" },
          { key: "assistant", label: "Asistente", path: "assistant" },
        ],
      },
    ],
  },
  {
    label: "Negocio",
    modules: [
      {
        key: "business",
        label: "Negocio",
        icon: Building2,
        description: "Perfil del negocio, claves y consumo de IA, conexiones y equipo.",
        tabs: [
          { key: "profile", label: "Perfil", path: "profile" },
          { key: "settings", label: "Claves y consumo", path: "settings", ownerOnly: true },
          { key: "connections", label: "Conexiones", path: "connections", ownerOnly: true },
          { key: "team", label: "Equipo", path: "team", ownerOnly: true },
        ],
      },
    ],
  },
];

const ALL_MODULES = [OVERVIEW, ...MODULE_GROUPS.flatMap((g) => g.modules)];

export function visibleTabs(mod: ModuleDef, role: "owner" | "manager" | undefined): TabDef[] {
  return mod.tabs.filter((t) => !t.ownerOnly || role === "owner");
}

// Which module and tab a pathname belongs to. /pieces/<id>/creatives is the
// Creativos tab; the rest of /pieces is Guiones.
export function activeLocation(pathname: string): { module: ModuleDef; tab: TabDef } | null {
  const m = pathname.match(/^\/business\/[^/]+(?:\/(.*))?$/);
  if (!m) return null;
  const rest = (m[1] ?? "").split("/").filter(Boolean);
  const segment = rest.length === 0 ? "" : rest[0] === "pieces" && rest[2] === "creatives" ? "distribution" : rest[0];
  for (const mod of ALL_MODULES) {
    const tab = mod.tabs.find((t) => t.path === segment || t.owns?.includes(segment));
    if (tab) return { module: mod, tab };
  }
  return null;
}

export function tabHref(businessId: string, tab: TabDef): string {
  return tab.path ? `/business/${businessId}/${tab.path}` : `/business/${businessId}`;
}

// A module's landing page is its first tab the role can see.
export function moduleHref(businessId: string, mod: ModuleDef, role?: "owner" | "manager"): string {
  return tabHref(businessId, visibleTabs(mod, role)[0] ?? mod.tabs[0]);
}

// Same tab in another business (used by the business switcher); falls back
// to the module's first tab, then to the overview.
export function sameTabHref(businessId: string, tab: TabDef | null, role?: "owner" | "manager"): string {
  if (!tab || (tab.ownerOnly && role !== "owner")) return `/business/${businessId}`;
  return tabHref(businessId, tab);
}
