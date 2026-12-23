import {
  House,
  Lightbulb,
  Clapperboard,
  Send,
  ChartColumnIncreasing,
  Building2,
  type LucideIcon,
} from "lucide-react";

// The app follows one simple flow, always inside the business selected in the
// sidebar. A step groups its pages as tabs, so the sidebar stays short and
// each job has one home:
//
//   1 Ideas     → oportunidades, competencia               (what to sell, what to say)
//   2 Crear     → campañas, guiones, creativos, videos     (make it)
//   3 Publicar  → calendario, publicaciones, enlaces       (get it out)
//   4 Medir     → resultados, consultas, asistente         (what worked, what next)
//   Mi negocio  → perfil, consumo de IA, conexiones, equipo
//
// `next` on a tab is what usually comes after it (bar at the end of the page).
//
// Each tab owns a route under /business/[id]/<path>; `owns` lists the other
// first segments that belong to it (detail pages). URLs never changed when
// modules were regrouped, so old links keep working.

export type TabDef = {
  key: string;
  label: string;
  path: string; // "" = the business overview
  owns?: string[];
  next?: { tab: string; label: string };
  ownerOnly?: boolean; // hidden for managers (lib/access.ts)
};

export type ModuleDef = {
  key: string;
  label: string;
  step?: number; // position in the marketing cycle (1-4)
  icon: LucideIcon;
  hint?: string; // what it holds, in a few words
  tabs: TabDef[];
};

export const OVERVIEW: ModuleDef = {
  key: "overview",
  label: "Inicio",
  icon: House,
  tabs: [{ key: "overview", label: "Inicio", path: "" }],
};

export const MODULE_GROUPS: { label: string; modules: ModuleDef[] }[] = [
  {
    label: "Tu flujo",
    modules: [
      {
        key: "opportunities",
        step: 1,
        label: "Ideas",
        hint: "Qué vender y qué decir",
        icon: Lightbulb,
        tabs: [
          { key: "ideas", label: "Oportunidades", path: "ideas", next: { tab: "campaigns", label: "Convierte una idea en campaña" } },
          { key: "competitors", label: "Competencia", path: "competitors", next: { tab: "ideas", label: "Mira tus oportunidades" } },
        ],
      },
      {
        key: "create",
        step: 2,
        label: "Crear",
        hint: "Campañas, guiones y videos",
        icon: Clapperboard,
        tabs: [
          { key: "campaigns", label: "Campañas", path: "campaigns", next: { tab: "copywriter", label: "Escribe los guiones" } },
          { key: "copywriter", label: "Guiones", path: "copywriter", owns: ["pieces"], next: { tab: "videos", label: "Arma los videos" } },
          { key: "distribution", label: "Creativos", path: "distribution", next: { tab: "calendar", label: "Ponle fecha a cada pieza" } },
          { key: "videos", label: "Videos", path: "videos", next: { tab: "calendar", label: "Ponles fecha en el calendario" } },
        ],
      },
      {
        key: "distribute",
        step: 3,
        label: "Publicar",
        hint: "Calendario, redes y enlaces",
        icon: Send,
        tabs: [
          { key: "calendar", label: "Calendario", path: "calendar", next: { tab: "publishing", label: "Revisa lo que va a salir" } },
          { key: "publishing", label: "Publicaciones", path: "publishing", next: { tab: "results", label: "Mira qué está funcionando" } },
          { key: "links", label: "Enlaces y WhatsApp", path: "links", next: { tab: "leads", label: "Anota quién te escribe" } },
        ],
      },
      {
        key: "learn",
        step: 4,
        label: "Medir",
        hint: "Consultas, ventas y qué repetir",
        icon: ChartColumnIncreasing,
        tabs: [
          { key: "results", label: "Resultados", path: "results", next: { tab: "ideas", label: "Busca la próxima idea" } },
          { key: "leads", label: "Consultas", path: "leads", next: { tab: "results", label: "Mira qué las trajo" } },
          { key: "assistant", label: "Asistente", path: "assistant", next: { tab: "campaigns", label: "Pásalo a una campaña" } },
        ],
      },
    ],
  },
  {
    label: "Negocio",
    modules: [
      {
        key: "business",
        label: "Mi negocio",
        icon: Building2,
        tabs: [
          { key: "profile", label: "Perfil", path: "profile" },
          { key: "settings", label: "Consumo de IA", path: "settings", ownerOnly: true },
          { key: "connections", label: "Conexiones", path: "connections", ownerOnly: true },
          { key: "team", label: "Equipo", path: "team", ownerOnly: true },
        ],
      },
    ],
  },
];

// The four numbered steps.
export const FLOW = MODULE_GROUPS[0].modules;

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

// What comes after a tab, and the step it belongs to.
export function nextTab(tab: TabDef): { label: string; tab: TabDef; module: ModuleDef } | null {
  if (!tab.next) return null;
  for (const mod of ALL_MODULES) {
    const found = mod.tabs.find((t) => t.key === tab.next!.tab);
    if (found) return { label: tab.next.label, tab: found, module: mod };
  }
  return null;
}

// Same tab in another business (used by the business switcher); falls back
// to the module's first tab, then to the overview.
export function sameTabHref(businessId: string, tab: TabDef | null, role?: "owner" | "manager"): string {
  if (!tab || (tab.ownerOnly && role !== "owner")) return `/business/${businessId}`;
  return tabHref(businessId, tab);
}
