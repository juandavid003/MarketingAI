// AI consumption per business. The platform runs only on Claude (text,
// strategy, reviews — it also looks at video frames) and Higgsfield (video
// and image generation), each on the client's own key. Every call is
// recorded as an AiUsageEvent so the client sees, month by month, what each
// part of the system cost on their own accounts, and can set a monthly cap.
//
// Pure part (prices, cost math, cap checks, summaries): unit-tested.
// Recording and reading live in lib/aiUsageServer.ts.

export type UsageProvider = "claude" | "higgsfield";

// What the spend was for — shown grouped in Mi negocio → Consumo de IA.
export const USAGE_FEATURES = {
  opportunities: "Detectar oportunidades",
  campaign: "Campañas",
  plan: "Plan de contenido",
  script: "Guiones",
  ideas: "Ideas de competencia",
  distribution: "Plan de distribución",
  copy: "Textos por red",
  scene_prompt: "Prompts de escenas",
  image_prompt: "Prompts de imágenes",
  take_review: "Revisión de tomas",
  video_edit: "Edición de videos con IA",
  insights: "Recomendaciones",
  assistant: "Asistente",
  video: "Escenas de video",
  image: "Imágenes",
} as const;
export type UsageFeature = keyof typeof USAGE_FEATURES;

export function featureLabel(feature: string): string {
  return (USAGE_FEATURES as Record<string, string>)[feature] ?? feature;
}

// USD per million tokens (Anthropic first-party prices, 2026-11). Cache
// writes cost 1.25× input. Used for the on-screen estimate only: Anthropic
// bills the client's own account, and its Console is the authority.
type TokenPrice = { input: number; output: number; cacheRead: number; cacheWrite: number };

function price(input: number, output: number, cacheRead: number): TokenPrice {
  return { input, output, cacheRead, cacheWrite: input * 1.25 };
}

export const CLAUDE_PRICES: Record<string, TokenPrice> = {
  "claude-fable-5-2": price(8, 40, 0.2),
  "claude-opus-5-5": price(4, 20, 0.2),
  "claude-sonnet-5-5": price(2, 10, 0.1),
  "claude-haiku-5-5": price(0.1, 0.5, 0.01),
  "claude-fable-5-1": price(10, 50, 1),
  "claude-fable-5": price(10, 50, 1),
  "claude-opus-5": price(5, 25, 0.5),
  "claude-sonnet-5": price(2, 10, 0.2),
  "claude-opus-4-8": price(5, 25, 0.5),
  "claude-opus-4-7": price(5, 25, 0.5),
  "claude-opus-4-6": price(5, 25, 0.5),
  "claude-sonnet-4-6": price(3, 15, 0.3),
  "claude-haiku-4-5": price(1, 5, 0.1),
};

// A model id the table doesn't know (a dated snapshot, a newer release)
// is priced as the current model of its family.
export function claudePrice(model: string): TokenPrice {
  const id = model.trim().toLowerCase();
  if (CLAUDE_PRICES[id]) return CLAUDE_PRICES[id];
  const known = Object.keys(CLAUDE_PRICES).find((k) => id.startsWith(k));
  if (known) return CLAUDE_PRICES[known];
  if (id.includes("haiku")) return CLAUDE_PRICES["claude-haiku-5-5"];
  if (id.includes("sonnet")) return CLAUDE_PRICES["claude-sonnet-5-5"];
  if (id.includes("fable") || id.includes("mythos")) return CLAUDE_PRICES["claude-fable-5-2"];
  return CLAUDE_PRICES["claude-opus-5-5"];
}

export type TokenUsage = {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
};

export function claudeCostUsd(model: string, u: TokenUsage): number {
  const p = claudePrice(model);
  return (
    (u.inputTokens * p.input +
      u.outputTokens * p.output +
      u.cacheReadTokens * p.cacheRead +
      u.cacheWriteTokens * p.cacheWrite) /
    1_000_000
  );
}

// "auto" (or nothing saved) = each task goes to the model that gives the
// best result for its cost (CLAUDE_ROUTE); a model id = that model for
// everything. Choices, prices and the why are in lib/aiCatalog.ts.
export const CLAUDE_AUTO = "auto";
export const DEFAULT_CLAUDE_MODEL = "claude-opus-5-5";
const SONNET = "claude-sonnet-5-5";

export const CLAUDE_ROUTE: Record<UsageFeature, string> = {
  opportunities: DEFAULT_CLAUDE_MODEL,
  campaign: DEFAULT_CLAUDE_MODEL,
  plan: DEFAULT_CLAUDE_MODEL,
  script: DEFAULT_CLAUDE_MODEL,
  distribution: DEFAULT_CLAUDE_MODEL,
  insights: DEFAULT_CLAUDE_MODEL,
  ideas: SONNET,
  copy: SONNET,
  scene_prompt: SONNET,
  image_prompt: SONNET,
  take_review: SONNET,
  video_edit: SONNET,
  assistant: SONNET,
  // Higgsfield features never reach Claude.
  video: SONNET,
  image: SONNET,
};

export function isClaudeAuto(model: string | null | undefined): boolean {
  const m = model?.trim();
  return !m || m === CLAUDE_AUTO;
}

// The model a call runs on. Without a feature (labels, key checks) the
// automatic choice is the strategy model.
export function resolveClaudeModel(choice: string | null | undefined, feature?: UsageFeature): string {
  if (!isClaudeAuto(choice)) return choice!.trim();
  const routed = feature ? CLAUDE_ROUTE[feature] : DEFAULT_CLAUDE_MODEL;
  // CLAUDE_DEFAULT_MODEL (ops) moves the strategy model of every automatic
  // business; the writing tasks stay on Sonnet.
  return routed === DEFAULT_CLAUDE_MODEL ? process.env.CLAUDE_DEFAULT_MODEL?.trim() || routed : routed;
}

// ---------------------------------------------------------------------------
// Monthly caps
// ---------------------------------------------------------------------------

export type Caps = { claude: number | null; higgsfield: number | null };

// null = allowed; otherwise the message shown. Claude's cost is only known
// after the call, so it is checked against what was already spent; for
// Higgsfield the estimate of the next generation is added.
export function capBlockedReason(provider: UsageProvider, spentUsd: number, capUsd: number | null, nextUsd = 0): string | null {
  if (capUsd == null || capUsd <= 0) return null;
  const name = provider === "claude" ? "Claude" : "Higgsfield";
  if (spentUsd >= capUsd) {
    return `Llegaste al tope mensual de ${formatUsd(capUsd)} que definiste para ${name} (llevas ${formatUsd(spentUsd)}). Súbelo en Mi negocio → Consumo de IA o espera al día 1.`;
  }
  if (nextUsd > 0 && spentUsd + nextUsd > capUsd) {
    return `Esta generación cuesta unos ${formatUsd(nextUsd)} y superaría tu tope mensual de ${formatUsd(capUsd)} para ${name} (llevas ${formatUsd(spentUsd)}). Súbelo en Mi negocio → Consumo de IA.`;
  }
  return null;
}

export function formatUsd(n: number): string {
  if (n > 0 && n < 0.01) return "< US$0,01";
  return `US$${n.toLocaleString("es", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)} mil`;
  return String(n);
}

// ---------------------------------------------------------------------------
// Summaries
// ---------------------------------------------------------------------------

export type UsageRow = {
  provider: string;
  feature: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  units: number;
  costUsd: number;
};

export type ProviderSummary = {
  costUsd: number;
  calls: number;
  inputTokens: number;
  outputTokens: number;
  units: number;
  byFeature: { feature: string; label: string; costUsd: number; calls: number }[];
};

export function summarizeUsage(rows: UsageRow[]): Record<UsageProvider, ProviderSummary> {
  const empty = (): ProviderSummary => ({ costUsd: 0, calls: 0, inputTokens: 0, outputTokens: 0, units: 0, byFeature: [] });
  const out: Record<UsageProvider, ProviderSummary> = { claude: empty(), higgsfield: empty() };
  for (const r of rows) {
    const s = out[r.provider as UsageProvider];
    if (!s) continue;
    s.costUsd += r.costUsd;
    s.calls += 1;
    s.inputTokens += r.inputTokens + r.cacheReadTokens + r.cacheWriteTokens;
    s.outputTokens += r.outputTokens;
    s.units += r.units;
    let f = s.byFeature.find((x) => x.feature === r.feature);
    if (!f) {
      f = { feature: r.feature, label: featureLabel(r.feature), costUsd: 0, calls: 0 };
      s.byFeature.push(f);
    }
    f.costUsd += r.costUsd;
    f.calls += 1;
  }
  for (const s of Object.values(out)) s.byFeature.sort((a, b) => b.costUsd - a.costUsd);
  return out;
}

// Straight-line projection of the month's spend from the days elapsed.
export function projectMonth(spentUsd: number, now: Date = new Date()): number {
  const day = now.getUTCDate() - 1 + now.getUTCHours() / 24;
  const daysInMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate();
  if (day < 1) return spentUsd;
  return (spentUsd / day) * daysInMonth;
}
