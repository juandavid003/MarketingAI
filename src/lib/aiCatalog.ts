// What the client can choose for each AI, what it costs and what we
// recommend — one place for Settings, the scene picker, the cost hints and
// the routing in askClaude(). Pure: no I/O, unit-tested.
//
// The rule behind every recommendation: the best result on social media for
// the money. The most expensive model is not always the best pick — a
// product shot doesn't need the premium video model, and a caption doesn't
// need the model that plans the campaign.

import { CLAUDE_AUTO, CLAUDE_PRICES, claudeCostUsd, resolveClaudeModel, type UsageFeature } from "@/lib/aiUsage";

// ---------------------------------------------------------------------------
// Claude
// ---------------------------------------------------------------------------

export { CLAUDE_AUTO, CLAUDE_ROUTE, isClaudeAuto } from "@/lib/aiUsage";

export type ClaudeChoice = {
  id: string; // model id, or "auto"
  name: string;
  tagline: string;
  bestFor: string;
  quality: 1 | 2 | 3 | 4 | 5; // for social media work, editorial
  recommended?: boolean;
};

export const CLAUDE_CHOICES: ClaudeChoice[] = [
  {
    id: CLAUDE_AUTO,
    name: "Automático",
    tagline: "El mejor resultado por dólar",
    bestFor:
      "Opus piensa la estrategia, las campañas y los guiones; Sonnet escribe los textos por red, los prompts de escenas y revisa tomas. Misma calidad donde importa, cerca de la mitad del costo.",
    quality: 5,
    recommended: true,
  },
  {
    id: "claude-opus-5-5",
    name: "Claude Opus 5.5",
    tagline: "La mejor estrategia",
    bestFor: "Todo con el modelo más fuerte para marketing. Úsalo si el presupuesto no es tema.",
    quality: 5,
  },
  {
    id: "claude-sonnet-5-5",
    name: "Claude Sonnet 5.5",
    tagline: "Equilibrio calidad / costo",
    bestFor: "Muy buen redactor y rápido. Para negocios con mucho volumen de piezas.",
    quality: 4,
  },
  {
    id: "claude-haiku-5-5",
    name: "Claude Haiku 5.5",
    tagline: "El más económico",
    bestFor: "Textos simples y pruebas. Las campañas y guiones salen más planos: no lo recomendamos para estrategia.",
    quality: 3,
  },
  {
    id: "claude-fable-5-2",
    name: "Claude Fable 5.2",
    tagline: "Máxima potencia",
    bestFor:
      "Cuesta el doble que Opus. En redes sociales la diferencia casi no se nota: sirve para análisis muy largos, no para el día a día.",
    quality: 5,
  },
];

// Shown under "Automático" in Settings.
export const CLAUDE_ROUTE_EXPLAINED: { tasks: string; model: string; why: string }[] = [
  {
    tasks: "Oportunidades, campañas, guiones, plan de distribución y aprendizajes",
    model: "Opus 5.5",
    why: "Es donde se gana o se pierde la venta: el ángulo, el hook y el orden del mensaje.",
  },
  {
    tasks: "Textos por red, ideas de competencia, prompts de escenas e imágenes, revisión de tomas, edición y asistente",
    model: "Sonnet 5.5",
    why: "Tareas de redacción y revisión donde Sonnet rinde igual por la mitad del precio.",
  },
];

export function claudeShortName(model: string): string {
  return CLAUDE_CHOICES.find((c) => c.id === model)?.name.replace("Claude ", "") ?? model;
}

// Typical size of each task (input / output tokens, thinking included), to
// show a price before anything runs. Editorial averages; the real cost of
// each call is measured and recorded.
export const TYPICAL_TOKENS: Partial<Record<UsageFeature, { input: number; output: number }>> = {
  opportunities: { input: 9_000, output: 6_000 },
  campaign: { input: 10_000, output: 7_000 },
  plan: { input: 8_000, output: 6_000 },
  script: { input: 6_000, output: 6_000 },
  ideas: { input: 10_000, output: 6_000 },
  distribution: { input: 6_000, output: 7_000 },
  copy: { input: 3_000, output: 3_000 },
  scene_prompt: { input: 4_000, output: 2_000 },
  image_prompt: { input: 2_000, output: 1_000 },
  take_review: { input: 6_000, output: 1_000 },
  video_edit: { input: 20_000, output: 2_000 },
  insights: { input: 10_000, output: 5_000 },
  assistant: { input: 8_000, output: 1_500 },
};

export function typicalClaudeCost(choice: string | null | undefined, feature: UsageFeature): number {
  const t = TYPICAL_TOKENS[feature];
  if (!t) return 0;
  return claudeCostUsd(resolveClaudeModel(choice, feature), {
    inputTokens: t.input,
    outputTokens: t.output,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
  });
}

// A complete campaign: the campaign, three scripts with their texts per
// network and distribution plan, scene prompts for one AI video.
export const CAMPAIGN_BUNDLE: [UsageFeature, number][] = [
  ["campaign", 1],
  ["script", 3],
  ["copy", 3],
  ["distribution", 1],
  ["scene_prompt", 1],
];

export function campaignBundleCost(choice: string | null | undefined): number {
  return CAMPAIGN_BUNDLE.reduce((sum, [f, n]) => sum + n * typicalClaudeCost(choice, f), 0);
}

export function isKnownClaudeModel(model: string): boolean {
  return model in CLAUDE_PRICES;
}

// ---------------------------------------------------------------------------
// Higgsfield — video scenes
// ---------------------------------------------------------------------------

export const VIDEO_AUTO = "auto";

export type VideoModel = {
  id: string; // Higgsfield endpoint path
  name: string;
  tagline: string;
  bestFor: string;
  usdPerSecond: number; // list price with the settings we send (sound on)
  resolution: string;
  sound: boolean;
  quality: 1 | 2 | 3 | 4 | 5;
};

// List prices returned by Higgsfield's pricing API (2026-12-13) for the
// exact settings lib/videoGen/providers/higgsfield.ts sends. Shown as
// guidance; the real price of each clip is asked to Higgsfield before it
// runs and recorded.
export const VIDEO_MODELS: VideoModel[] = [
  {
    id: "kling-video/v3.0/std/text-to-video",
    name: "Kling 3.0 Standard",
    tagline: "El de mejor precio",
    bestFor: "Producto, plato, local o detalle: un movimiento de cámara suave luce igual que en los modelos caros.",
    usdPerSecond: 0.1071,
    resolution: "720p",
    sound: true,
    quality: 3,
  },
  {
    id: "kling-video/v3.0/pro/text-to-video",
    name: "Kling 3.0 Pro",
    tagline: "Personas y manos en acción",
    bestFor: "Gente cocinando, sirviendo o usando el producto, con detalle en 1080p. Más barato que Seedance.",
    usdPerSecond: 0.1443,
    resolution: "1080p",
    sound: true,
    quality: 4,
  },
  {
    id: "bytedance/seedance-2.0/text-to-video",
    name: "Seedance 2.0",
    tagline: "La voz más natural",
    bestFor: "Escenas con voz en el clip: la voz y el movimiento salen sincronizados. Ideal para el hook hablado.",
    usdPerSecond: 0.1735,
    resolution: "720p",
    sound: true,
    quality: 5,
  },
  {
    id: "bytedance/seedance-2.5/text-to-video",
    name: "Seedance 2.5",
    tagline: "Lo más nuevo",
    bestFor: "Un poco más fino que 2.0 y 50% más caro. Vale la pena solo para la escena estrella de una campaña.",
    usdPerSecond: 0.2647,
    resolution: "720p",
    sound: true,
    quality: 5,
  },
  {
    id: "alibaba/happy-horse/v1.1/text-to-video",
    name: "Happy Horse 1.1",
    tagline: "1080p sin sonido",
    bestFor: "Planos bonitos que irán con música. No genera voz: para escenas con diálogo no sirve.",
    usdPerSecond: 0.18,
    resolution: "1080p",
    sound: false,
    quality: 4,
  },
];

export function videoModelInfo(id: string): VideoModel | null {
  return VIDEO_MODELS.find((m) => m.id === id) ?? null;
}

// Readable name for any Higgsfield model id (video or image).
export function videoModelName(id: string): string {
  const known = videoModelInfo(id);
  if (known) return known.name;
  if (/soul/i.test(id)) return /v2/.test(id) ? "Soul 2" : "Soul";
  const parts = id.split("/").filter((p) => !/^(text|image)-to-(video|image)$/.test(p));
  return parts.slice(-2).join(" ").replace(/[-_]/g, " ") || id;
}

export function isVideoAuto(model: string | null | undefined): boolean {
  const m = model?.trim();
  return !m || m === VIDEO_AUTO;
}

export type SceneForModel = { kind: "action" | "still" | "mixed"; hasVoice: boolean };

export type VideoPick = { model: string; reason: string };

// Automatic mode: the best clip for the money, per scene.
export function recommendVideoModel(scene: SceneForModel): VideoPick {
  if (scene.kind === "still") {
    return {
      model: "kling-video/v3.0/std/text-to-video",
      reason: scene.hasVoice
        ? "Producto o lugar con voz en off: Kling Standard lo luce con un movimiento suave y cuesta ~40% menos que Seedance."
        : "Producto o lugar: Kling Standard lo luce con un movimiento suave y cuesta ~40% menos que Seedance.",
    };
  }
  if (scene.hasVoice) {
    return {
      model: "bytedance/seedance-2.0/text-to-video",
      reason: "Hay voz en la escena: Seedance 2.0 sincroniza mejor voz y movimiento, y en Reels y TikTok eso se nota.",
    };
  }
  return {
    model: "kling-video/v3.0/pro/text-to-video",
    reason: "Personas y manos en movimiento sin diálogo: Kling Pro da el detalle en 1080p y cuesta menos que Seedance.",
  };
}

export function videoClipCost(model: string, seconds: number): number | null {
  const info = videoModelInfo(model);
  return info ? info.usdPerSecond * seconds : null;
}

// When Higgsfield can't price a clip it's charged at list price; a model
// that isn't in the catalog, as the dearest one that is (never for free).
export function fallbackClipCost(model: string, seconds: number): number {
  return videoClipCost(model, seconds) ?? Math.max(...VIDEO_MODELS.map((m) => m.usdPerSecond)) * seconds;
}

// ---------------------------------------------------------------------------
// Higgsfield — images
// ---------------------------------------------------------------------------

export const IMAGE_MODEL_INFO = {
  name: "Soul 2",
  usdPerImage: 0.006, // 1080p, Higgsfield pricing API 2026-12-13
  bestFor: "Fotos publicitarias realistas para anuncios y carruseles. Tan barato que no hace falta elegir otro.",
};

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

// Short estimate for buttons and pickers: "≈ US$0,18".
export function approxUsd(n: number): string {
  if (n <= 0) return "US$0";
  if (n < 0.01) return "< US$0,01";
  const digits = n < 1 ? 2 : n < 100 ? 2 : 0;
  return `≈ US$${n.toLocaleString("es", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}
