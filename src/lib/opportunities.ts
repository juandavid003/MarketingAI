import { askClaude, extractJson, type ClaudeAi } from "@/lib/claude";
import { formatBusinessContext, languageInstruction, type AiBusinessContext } from "@/lib/businessContext";

// Etapa 1 · Detectar oportunidades. Claude reads everything the system knows
// about the business — profile and products, the commercial dates coming up,
// what competitors are doing, and what past campaigns brought — and proposes
// what to sell, what promotion to launch and what to communicate now. Each
// opportunity becomes a campaign with one click.

export type Opportunity = {
  tipo: "vender" | "promocion" | "comunicar";
  titulo: string;
  porQue: string; // the evidence: which date, data or result supports it
  objetivo: string; // ready to use as the campaign goal
  urgencia: "esta_semana" | "este_mes" | "puede_esperar";
};

export type OpportunityScanContent = {
  resumen: string;
  oportunidades: Opportunity[];
};

export type OpportunityInput = {
  business: AiBusinessContext;
  seasonal: string[]; // "San Valentín · 14 feb · en 12 días: ángulo…"
  competitorIdeas: string[]; // patterns and opportunities from competitor analysis
  learnings: string[]; // lib/growthMemory.ts
  dataInsights: string[]; // rule-based insights from the connected pages
  today: string;
};

export function buildOpportunitiesPrompt(input: OpportunityInput): string {
  const list = (title: string, items: string[], empty: string) =>
    `${title}:\n${items.length ? items.map((i) => `- ${i}`).join("\n") : `(${empty})`}`;
  return `Eres el director comercial y de marketing de este negocio local. Hoy es ${input.today}. Tu trabajo: decidir qué conviene vender, qué promoción lanzar y qué necesita comunicar el negocio en las próximas semanas, para conseguir clientes de forma constante.

${formatBusinessContext(input.business)}

${list("Fechas comerciales que vienen", input.seasonal, "ninguna cercana")}

${list("Lo que le funciona a la competencia", input.competitorIdeas, "sin análisis de competencia todavía")}

${list("Resultados de campañas anteriores de este negocio", input.learnings, "todavía no hay resultados registrados")}

${list("Señales en sus redes", input.dataInsights, "sin datos de redes conectadas")}

${languageInstruction(input.business)}

Propón entre 3 y 5 oportunidades concretas, de mayor a menor impacto esperado. Cada una debe apoyarse en algo de arriba (una fecha, un producto del perfil, un resultado anterior, algo de la competencia) y decirlo en "porQue". No inventes cifras ni datos que no estén arriba. "objetivo" es la frase que el dueño usaría para crear la campaña, con una meta medible si es razonable (ej. "Conseguir 20 reservas para el Día de la Madre por WhatsApp").

Responde ÚNICAMENTE con JSON válido:
{"resumen": "en 1-2 frases, el foco comercial recomendado para estas semanas", "oportunidades": [{"tipo": "vender | promocion | comunicar", "titulo": "corto", "porQue": "la evidencia", "objetivo": "frase para crear la campaña", "urgencia": "esta_semana | este_mes | puede_esperar"}]}`;
}

const TIPOS = ["vender", "promocion", "comunicar"] as const;
const URGENCIAS = ["esta_semana", "este_mes", "puede_esperar"] as const;

function s(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

export function validateOpportunities(value: unknown): OpportunityScanContent {
  const v = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
  const oportunidades = (Array.isArray(v.oportunidades) ? v.oportunidades : [])
    .map((o) => (typeof o === "object" && o !== null ? (o as Record<string, unknown>) : {}))
    .map(
      (o): Opportunity => ({
        tipo: TIPOS.find((t) => t === s(o.tipo)) ?? "vender",
        titulo: s(o.titulo).slice(0, 120),
        porQue: s(o.porQue).slice(0, 400),
        objetivo: s(o.objetivo).slice(0, 300),
        urgencia: URGENCIAS.find((u) => u === s(o.urgencia)) ?? "este_mes",
      })
    )
    .filter((o) => o.titulo && o.objetivo)
    .slice(0, 5);
  if (oportunidades.length === 0) throw new Error("Claude no devolvió oportunidades. Intenta de nuevo.");
  return { resumen: s(v.resumen), oportunidades };
}

export async function detectOpportunities(ai: ClaudeAi, input: OpportunityInput): Promise<OpportunityScanContent> {
  const raw = await askClaude(ai, { feature: "opportunities", prompt: buildOpportunitiesPrompt(input), maxTokens: 2500 });
  return validateOpportunities(extractJson(raw));
}

export const OPPORTUNITY_TYPE_LABEL: Record<Opportunity["tipo"], string> = {
  vender: "Qué vender",
  promocion: "Promoción",
  comunicar: "Qué comunicar",
};

export const URGENCY_LABEL: Record<Opportunity["urgencia"], string> = {
  esta_semana: "Esta semana",
  este_mes: "Este mes",
  puede_esperar: "Puede esperar",
};
