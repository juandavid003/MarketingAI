import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { claudeCostUsd, resolveClaudeModel, type UsageFeature } from "@/lib/aiUsage";
import { typicalClaudeCost } from "@/lib/aiCatalog";
import { aiAccess, chargeUsage } from "@/lib/credits";

// The one door to Claude. Every text/strategy/review call in the app goes
// through askClaude(): the key and who pays (lib/credits.ts), the model for
// the task (lib/aiUsage.ts CLAUDE_ROUTE) and a usage record per call.

export type ClaudeAi = { businessId: string; model: string | null };

// Thrown for problems with a message fit to show as-is.
export class ClaudeError extends Error {}

export function businessClaude(business: { id: string; aiModel: string | null }): ClaudeAi {
  return { businessId: business.id, model: business.aiModel };
}

export type ClaudeImage = { mediaType: "image/jpeg" | "image/png"; data: string; caption?: string };

// Models that accept the server-side refusal fallback in its "default" form.
const FALLBACK_MODELS = /^claude-(fable-5-[12]|opus-5-5|opus-5|sonnet-5-5)$/;

export async function askClaude(
  ai: ClaudeAi,
  input: {
    feature: UsageFeature;
    prompt: string;
    images?: ClaudeImage[];
    // Rough size of the answer we expect; thinking needs room on top.
    maxTokens?: number;
    effort?: "low" | "medium" | "high";
    model?: string; // overrides the business's model (rare)
  }
): Promise<string> {
  const access = await aiAccess(ai.businessId, "claude", typicalClaudeCost(null, input.feature));
  // On credits, always the model that gives the best result for its cost;
  // choosing another one is for whoever pays the key.
  const model =
    access.mode === "credits"
      ? resolveClaudeModel(null, input.feature)
      : (input.model ?? resolveClaudeModel(ai.model, input.feature));
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  for (const img of input.images ?? []) {
    if (img.caption) content.push({ type: "text", text: img.caption });
    content.push({ type: "image", source: { type: "base64", media_type: img.mediaType, data: img.data } });
  }
  content.push({ type: "text", text: input.prompt });

  const client = new Anthropic({ apiKey: access.apiKey, maxRetries: 2 });
  let message: Anthropic.Beta.BetaMessage;
  try {
    // Streamed so a long answer (thinking + JSON) never hits the HTTP
    // timeout; finalMessage() returns the whole response.
    message = await client.beta.messages
      .stream({
        model,
        max_tokens: Math.max(16_000, (input.maxTokens ?? 2_000) * 4),
        output_config: { effort: input.effort ?? "medium" },
        ...(FALLBACK_MODELS.test(model)
          ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
          : {}),
        messages: [{ role: "user", content }],
      })
      .finalMessage();
  } catch (err) {
    throw friendlyError(err, access.mode === "own");
  }

  const u = message.usage;
  const usage = {
    inputTokens: u.input_tokens ?? 0,
    outputTokens: u.output_tokens ?? 0,
    cacheReadTokens: u.cache_read_input_tokens ?? 0,
    cacheWriteTokens: u.cache_creation_input_tokens ?? 0,
  };
  await chargeUsage(access, {
    feature: input.feature,
    model: message.model,
    ...usage,
    costUsd: claudeCostUsd(message.model, usage),
  });

  if (message.stop_reason === "refusal") {
    throw new ClaudeError("Claude no quiso responder esta solicitud. Reformula el pedido e intenta de nuevo.");
  }
  const text = message.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
  if (!text) throw new ClaudeError("Claude devolvió una respuesta vacía. Intenta de nuevo.");
  return text;
}

function friendlyError(err: unknown, ownKey: boolean): Error {
  // On the platform's key the client can't fix the account: log what
  // happened for us and tell them only what they can do.
  if (!ownKey && err instanceof Anthropic.APIError) {
    console.error("[askClaude] platform key", err.status, err.message);
    return new ClaudeError(
      err instanceof Anthropic.RateLimitError
        ? "Hay mucha demanda en este momento. Espera un minuto y vuelve a intentar."
        : "La IA no respondió. Intenta de nuevo en unos minutos; no se descontaron créditos."
    );
  }
  if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
    return new ClaudeError("Anthropic rechazó tu API key de Claude. Revísala en Mi negocio → Consumo de IA.");
  }
  if (err instanceof Anthropic.NotFoundError) {
    return new ClaudeError("Anthropic no reconoce el modelo elegido. Cámbialo en Mi negocio → Consumo de IA.");
  }
  if (err instanceof Anthropic.RateLimitError) {
    return new ClaudeError("Tu cuenta de Anthropic llegó a su límite de uso por minuto. Espera un momento y vuelve a intentar.");
  }
  if (err instanceof Anthropic.BadRequestError && /credit|balance|billing/i.test(err.message)) {
    return new ClaudeError("Tu cuenta de Anthropic no tiene saldo. Recárgala en console.anthropic.com y vuelve a intentar.");
  }
  if (err instanceof Anthropic.APIError) {
    return new ClaudeError(`Claude respondió con un error (${err.status ?? "sin estado"}): ${err.message}`);
  }
  return err instanceof Error ? err : new Error("No se pudo contactar a Claude.");
}

// Claude sometimes wraps JSON in a fence or adds a sentence; take the object.
export function extractJson(text: string): unknown {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) return JSON.parse(cleaned.slice(start, end + 1));
    throw new Error("No se pudo interpretar la respuesta de la IA como JSON.");
  }
}
