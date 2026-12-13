import type { VideoGenProvider } from "./types";
import { higgsfieldProvider } from "./providers/higgsfield";

export type { AspectRatio, KeySource, VideoGenProvider, VideoGenRequest, VideoGenResult } from "./types";
export { VideoGenError } from "./types";

// Registry of AI video providers. To add one: implement VideoGenProvider in
// ./providers/<id>.ts and list it here — Settings, the scene picker, the
// recommendation and the background job read this list.
export const VIDEO_PROVIDERS: VideoGenProvider[] = [higgsfieldProvider];

export function getVideoProvider(id: string | null | undefined): VideoGenProvider | null {
  return VIDEO_PROVIDERS.find((p) => p.id === id) ?? null;
}

// Per-provider model overrides chosen by the business, stored as JSON
// ({"higgsfield": "bytedance/…"}) in Business.videoAiModels.
export function parseVideoModels(raw: string | null | undefined): Record<string, string> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed).filter((e): e is [string, string] => typeof e[1] === "string" && e[1].trim() !== "")
    );
  } catch {
    return {};
  }
}

// Business override → server default (VIDEO_AI_DEFAULT_MODEL_<ID>) → the
// provider's built-in default. The env lets ops move every business that
// didn't pick a model to a new one without changing code.
// "auto" (choose per scene, lib/aiCatalog.ts) resolves here to the default:
// callers that know the scene pick its model with recommendVideoModel().
export function resolveVideoModel(provider: VideoGenProvider, override: string | null | undefined): string {
  const envKey = `VIDEO_AI_DEFAULT_MODEL_${provider.id.toUpperCase().replace(/[^A-Z0-9]/g, "_")}`;
  const own = override?.trim();
  return (own && own !== "auto" ? own : "") || process.env[envKey]?.trim() || provider.defaultModel;
}

// The business's choice for a provider: "auto" (default) or a model id.
export function videoModelChoice(raw: string | null | undefined, providerId = "higgsfield"): string {
  return parseVideoModels(raw)[providerId]?.trim() || "auto";
}

export { sceneVideoPrompt, promptWithNarration } from "./prompt";
