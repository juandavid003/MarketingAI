import { formatBusinessContext, languageInstruction, type AiBusinessContext } from "@/lib/businessContext";
import { askClaude, extractJson, type ClaudeAi, type ClaudeImage } from "@/lib/claude";
import { resolveClaudeModel } from "@/lib/aiUsage";

// Campaign-level generators (campaign, storyboard, uploaded-video cut, image
// prompt). Every call goes to Claude on the business's own key (lib/claude.ts).
export { extractJson };

export type GeneratedCampaign = {
  objetivo: string;
  audiencia: string;
  concepto: string;
  contenido: { hook: string; formato: string }[];
  oferta: string;
  cta: string;
  // Since 2026-12-09 (older campaigns don't have them):
  meta?: string; // measurable goal, e.g. "30 pedidos de hamburguesas esta semana"
  publico?: { segmento: string; angulo: string }[]; // variants for different audiences
  captacion?: { canal: "whatsapp" | "formulario" | "reservas" | "web"; mensaje: string; porQue: string };
  medicion?: string; // what to look at to know if it worked
};

// Full business profile — built once by lib/businessContext.ts and rendered
// into every prompt by formatBusinessContext().
type CampaignBusinessInput = AiBusinessContext;

function buildPrompt(
  business: CampaignBusinessInput,
  insightSummary: string,
  briefKind: "insight" | "goal",
  learnings: string[]
): string {
  const briefLabel = briefKind === "goal" ? "Lo que el dueño del negocio quiere lograr" : "Oportunidad detectada";
  const basisPhrase =
    briefKind === "goal"
      ? "basada en lo que el dueño del negocio te pide directamente."
      : "basada en la oportunidad detectada.";

  const history =
    learnings.length > 0
      ? `\nLo que ya sabemos de campañas anteriores de este negocio (datos reales; úsalos para repetir lo que funcionó y evitar lo que no):\n${learnings.map((l) => `- ${l}`).join("\n")}\n`
      : "\nEs una de las primeras campañas de este negocio: aún no hay resultados anteriores.\n";

  return `Eres un estratega de marketing experto en negocios locales. Genera una campaña completa para el siguiente negocio, ${basisPhrase} La campaña no termina en el contenido: debe llevar a la gente a un canal de captación medible (WhatsApp, formulario, reservas o página de venta) para que el negocio sepa qué campaña trae clientes.

${formatBusinessContext(business)}

${briefLabel}: ${insightSummary}
${history}
${languageInstruction(business)}

Responde ÚNICAMENTE con un objeto JSON válido (sin texto adicional, sin markdown, sin comentarios) con esta forma exacta:
{
  "objetivo": "el objetivo concreto de esta campaña",
  "audiencia": "descripción breve del público objetivo de esta campaña específica",
  "concepto": "la gran idea o hook central de la campaña, en una frase",
  "contenido": [
    { "hook": "texto del gancho inicial", "formato": "ej. Reel, Post, Historia" }
  ],
  "oferta": "oferta u oferta especial recomendada",
  "cta": "llamado a la acción concreto",
  "meta": "meta medible y realista para esta campaña (ej. 30 pedidos por WhatsApp en 7 días); si el dueño dio una cifra, úsala",
  "publico": [
    { "segmento": "un público distinto al que le habla esta campaña", "angulo": "cómo cambia el mensaje para ese público" }
  ],
  "captacion": {
    "canal": "whatsapp | formulario | reservas | web",
    "mensaje": "si el canal es whatsapp, el mensaje preconfigurado que el cliente envía al tocar el enlace (corto, en primera persona, nombrando la oferta); si no, el texto del botón",
    "porQue": "por qué este canal para este negocio y esta oferta, en una frase"
  },
  "medicion": "qué mirar al final de la campaña para saber si funcionó (clics, conversaciones, pedidos, costo por oportunidad)"
}
Incluye entre 3 y 4 elementos en "contenido" (enfoques distintos, no variaciones de la misma frase) y 2 o 3 en "publico". Prefiere WhatsApp como canal si el negocio tiene WhatsApp y vende por conversación. No prometas resultados garantizados.`;
}

function validateCampaign(value: unknown): GeneratedCampaign {
  if (typeof value !== "object" || value === null) {
    throw new Error("La IA devolvió una respuesta con formato inesperado.");
  }
  const v = value as Record<string, unknown>;
  const required = ["objetivo", "audiencia", "concepto", "oferta", "cta"];
  for (const field of required) {
    if (typeof v[field] !== "string" || (v[field] as string).length === 0) {
      throw new Error(`La IA no incluyó el campo "${field}" en su respuesta.`);
    }
  }
  if (!Array.isArray(v.contenido) || v.contenido.length === 0) {
    throw new Error('La IA no incluyó el campo "contenido" en su respuesta.');
  }
  const contenido = v.contenido.map((item) => {
    if (typeof item !== "object" || item === null) {
      throw new Error('Un elemento de "contenido" tiene formato inesperado.');
    }
    const c = item as Record<string, unknown>;
    return {
      hook: typeof c.hook === "string" ? c.hook : "",
      formato: typeof c.formato === "string" ? c.formato : "Post",
    };
  });

  return {
    objetivo: v.objetivo as string,
    audiencia: v.audiencia as string,
    concepto: v.concepto as string,
    contenido,
    oferta: v.oferta as string,
    cta: v.cta as string,
    meta: str(v.meta) || undefined,
    publico: (Array.isArray(v.publico) ? v.publico : [])
      .map((p) => (typeof p === "object" && p !== null ? (p as Record<string, unknown>) : {}))
      .map((p) => ({ segmento: str(p.segmento), angulo: str(p.angulo) }))
      .filter((p) => p.segmento)
      .slice(0, 3),
    captacion: parseCaptacion(v.captacion),
    medicion: str(v.medicion) || undefined,
  };
}

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

const CHANNELS = ["whatsapp", "formulario", "reservas", "web"] as const;

function parseCaptacion(value: unknown): GeneratedCampaign["captacion"] {
  if (typeof value !== "object" || value === null) return undefined;
  const c = value as Record<string, unknown>;
  const canal = CHANNELS.find((ch) => ch === str(c.canal).toLowerCase()) ?? "whatsapp";
  const mensaje = str(c.mensaje).slice(0, 400);
  if (!mensaje) return undefined;
  return { canal, mensaje, porQue: str(c.porQue) };
}

export async function generateCampaign(input: {
  ai: ClaudeAi;
  business: CampaignBusinessInput;
  insightSummary: string;
  briefKind?: "insight" | "goal";
  learnings?: string[]; // what past campaigns of this business brought (lib/growthMemory.ts)
}): Promise<{ content: GeneratedCampaign; resolvedModel: string }> {
  const resolvedModel = resolveClaudeModel(input.ai.model, "campaign");
  const prompt = buildPrompt(input.business, input.insightSummary, input.briefKind ?? "insight", input.learnings ?? []);
  const rawText = await askClaude(input.ai, { feature: "campaign", prompt, maxTokens: 2500 });
  const content = validateCampaign(extractJson(rawText));
  return { content, resolvedModel };
}

export type GeneratedStoryboard = {
  duracionTotal: string;
  escenas: {
    numero: number;
    duracionSegundos: number;
    visual: string;
    textoPantalla: string;
    vozEnOff: string;
  }[];
};

function buildStoryboardPrompt(input: {
  business: CampaignBusinessInput;
  concepto: string;
  oferta: string;
  cta: string;
  hook: string;
  formato: string;
}): string {
  return `Eres un guionista experto en contenido de video corto para redes sociales (Reels, TikTok, Stories). Crea un storyboard/guion detallado para la siguiente pieza de contenido, parte de una campaña de marketing. El dueño del negocio lo grabará con su celular, así que cada escena debe decir con claridad qué mostrar, qué decir y cómo grabarlo.

${formatBusinessContext(input.business)}

${languageInstruction(input.business)}

Concepto de campaña: ${input.concepto}
Oferta: ${input.oferta}
CTA de campaña: ${input.cta}

Pieza de contenido a guionizar:
Formato: ${input.formato}
Hook/gancho inicial: "${input.hook}"

Responde ÚNICAMENTE con un objeto JSON válido (sin texto adicional, sin markdown, sin comentarios) con esta forma exacta:
{
  "duracionTotal": "ej. 30-45 segundos",
  "escenas": [
    {
      "numero": 1,
      "duracionSegundos": 5,
      "visual": "descripción de lo que se ve en cámara/pantalla",
      "textoPantalla": "texto que aparece en pantalla, o cadena vacía si no aplica",
      "vozEnOff": "guion hablado o narración de esta escena, o cadena vacía si no aplica"
    }
  ]
}
Incluye entre 4 y 7 escenas que cubran, en orden: el gancho inicial, el desarrollo/contexto, la oferta, y el CTA final.`;
}

function validateStoryboard(value: unknown): GeneratedStoryboard {
  if (typeof value !== "object" || value === null) {
    throw new Error("La IA devolvió una respuesta con formato inesperado.");
  }
  const v = value as Record<string, unknown>;
  if (typeof v.duracionTotal !== "string" || v.duracionTotal.length === 0) {
    throw new Error('La IA no incluyó el campo "duracionTotal" en su respuesta.');
  }
  if (!Array.isArray(v.escenas) || v.escenas.length === 0) {
    throw new Error('La IA no incluyó el campo "escenas" en su respuesta.');
  }
  const escenas = v.escenas.map((item, index) => {
    if (typeof item !== "object" || item === null) {
      throw new Error('Un elemento de "escenas" tiene formato inesperado.');
    }
    const e = item as Record<string, unknown>;
    return {
      numero: typeof e.numero === "number" ? e.numero : index + 1,
      duracionSegundos: typeof e.duracionSegundos === "number" ? e.duracionSegundos : 5,
      visual: typeof e.visual === "string" ? e.visual : "",
      textoPantalla: typeof e.textoPantalla === "string" ? e.textoPantalla : "",
      vozEnOff: typeof e.vozEnOff === "string" ? e.vozEnOff : "",
    };
  });

  return { duracionTotal: v.duracionTotal, escenas };
}

export async function generateStoryboard(input: {
  ai: ClaudeAi;
  business: CampaignBusinessInput;
  concepto: string;
  oferta: string;
  cta: string;
  hook: string;
  formato: string;
}): Promise<{ content: GeneratedStoryboard; resolvedModel: string }> {
  const resolvedModel = resolveClaudeModel(input.ai.model, "script");
  const prompt = buildStoryboardPrompt(input);
  const rawText = await askClaude(input.ai, { feature: "script", prompt, maxTokens: 2000 });
  const content = validateStoryboard(extractJson(rawText));
  return { content, resolvedModel };
}

export type VideoAnalysis = {
  startSeconds: number;
  endSeconds: number;
  reason: string;
  hook: string;
  cta: string;
};

function buildVideoAnalysisPrompt(input: {
  business: CampaignBusinessInput;
  speech: [number, number][];
  spokenText: string | null;
  totalDurationSeconds: number;
  frameCount: number;
}): string {
  const speechLines = input.speech.map(([s, e]) => `[${s.toFixed(1)}s - ${e.toFixed(1)}s]`).join(" ");

  return `Eres un editor de video experto en contenido corto para redes sociales (Reels, TikTok). Te doy ${input.frameCount} fotogramas de un video grabado por un negocio (cada uno indica su segundo) y los tramos donde se oye voz.

${formatBusinessContext(input.business)}

${languageInstruction(input.business)}

Duración total del video: ${input.totalDurationSeconds.toFixed(1)} segundos
Tramos con voz: ${speechLines || "(no se detectó voz)"}
${input.spokenText?.trim() ? `Lo que se dice en el video, según el dueño: "${input.spokenText.trim()}"` : "No tienes la transcripción: no inventes lo que se dice."}

Elige el mejor fragmento continuo de este video para convertirlo en un clip corto vertical (empieza y termina en los bordes de un tramo de voz, nunca a mitad de una frase), y sugiere un hook y un CTA para acompañarlo (en el idioma del contenido indicado arriba).

Responde ÚNICAMENTE con un objeto JSON válido (sin texto adicional, sin markdown) con esta forma exacta:
{
  "startSeconds": 0,
  "endSeconds": 0,
  "reason": "por qué elegiste este fragmento",
  "hook": "texto corto y llamativo para mostrar en pantalla al inicio del clip",
  "cta": "llamado a la acción para cerrar el clip"
}
El fragmento debe durar entre 15 y 45 segundos, y startSeconds/endSeconds deben estar dentro de [0, ${input.totalDurationSeconds.toFixed(1)}].`;
}

function validateVideoAnalysis(value: unknown, totalDurationSeconds: number): VideoAnalysis {
  if (typeof value !== "object" || value === null) {
    throw new Error("La IA devolvió una respuesta con formato inesperado.");
  }
  const v = value as Record<string, unknown>;
  const required = ["reason", "hook", "cta"];
  for (const field of required) {
    if (typeof v[field] !== "string" || (v[field] as string).length === 0) {
      throw new Error(`La IA no incluyó el campo "${field}" en su respuesta.`);
    }
  }
  if (typeof v.startSeconds !== "number" || typeof v.endSeconds !== "number") {
    throw new Error("La IA no incluyó los tiempos de inicio/fin del fragmento.");
  }

  // Defensive clamping: these numbers drive ffmpeg trimming directly, so a
  // malformed or out-of-range response shouldn't be able to break rendering.
  let start = Math.max(0, Math.min(v.startSeconds, totalDurationSeconds));
  let end = Math.max(0, Math.min(v.endSeconds, totalDurationSeconds));
  if (end <= start) {
    start = 0;
    end = Math.min(30, totalDurationSeconds);
  }

  return {
    startSeconds: start,
    endSeconds: end,
    reason: v.reason as string,
    hook: v.hook as string,
    cta: v.cta as string,
  };
}

// Claude can't hear audio: it watches frames and knows where the voice is
// (silence detection), plus what is said if the owner typed it.
export async function analyzeUploadedVideo(input: {
  ai: ClaudeAi;
  business: CampaignBusinessInput;
  frames: ClaudeImage[];
  speech: [number, number][];
  spokenText: string | null;
  totalDurationSeconds: number;
}): Promise<{ content: VideoAnalysis; resolvedModel: string }> {
  const resolvedModel = resolveClaudeModel(input.ai.model, "video_edit");
  const prompt = buildVideoAnalysisPrompt({ ...input, frameCount: input.frames.length });
  const rawText = await askClaude(input.ai, { feature: "video_edit", prompt, images: input.frames, maxTokens: 800 });
  const content = validateVideoAnalysis(extractJson(rawText), input.totalDurationSeconds);
  return { content, resolvedModel };
}

function buildImagePromptPrompt(input: {
  business: CampaignBusinessInput;
  concepto: string;
  oferta: string;
  hook: string;
  formato: string;
}): string {
  return `Eres un director de arte experto en publicidad para redes sociales. Escribe un prompt en INGLÉS, detallado y vívido, para un modelo de generación de imágenes (Higgsfield Soul), que produzca una imagen publicitaria para la siguiente pieza de contenido.

Business context (Spanish):
${formatBusinessContext(input.business)}

Campaign concept: ${input.concepto}
Offer: ${input.oferta}
Content hook: "${input.hook}"
Format: ${input.formato}

Responde ÚNICAMENTE con un objeto JSON válido (sin texto adicional, sin markdown) con esta forma exacta:
{
  "imagePrompt": "prompt detallado en inglés para el modelo de imagen, describiendo composición, estilo, iluminación y ánimo — sin incluir texto/letras dentro de la imagen"
}`;
}

function validateImagePromptResult(value: unknown): string {
  if (typeof value !== "object" || value === null) {
    throw new Error("La IA devolvió una respuesta con formato inesperado.");
  }
  const v = value as Record<string, unknown>;
  if (typeof v.imagePrompt !== "string" || v.imagePrompt.length === 0) {
    throw new Error('La IA no incluyó el campo "imagePrompt" en su respuesta.');
  }
  return v.imagePrompt;
}

export async function generateImagePrompt(input: {
  ai: ClaudeAi;
  business: CampaignBusinessInput;
  concepto: string;
  oferta: string;
  hook: string;
  formato: string;
}): Promise<{ imagePrompt: string; resolvedModel: string }> {
  const resolvedModel = resolveClaudeModel(input.ai.model, "image_prompt");
  const prompt = buildImagePromptPrompt(input);
  const rawText = await askClaude(input.ai, { feature: "image_prompt", prompt, maxTokens: 800, effort: "low" });
  const imagePrompt = validateImagePromptResult(extractJson(rawText));
  return { imagePrompt, resolvedModel };
}
