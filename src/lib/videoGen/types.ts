// AI video generation, provider-agnostic.
//
// Video models change fast (OpenAI shut down the Sora 2 API on 2026-09-24;
// Google retired the Veo 3.1 previews on 2026-10-22). So the app never talks
// to a model directly: it asks a VideoGenProvider for "a clip of N seconds
// in this aspect ratio, showing this, with this narration" and gets an mp4
// back. Swapping models is a settings change (Business.videoAiModels or the
// env default); adding a provider is one file in ./providers plus a line in
// ./index.ts. See docs/AI_VIDEO.md.

export type AspectRatio = "9:16" | "16:9" | "1:1";

export type VideoGenRequest = {
  visual: string; // what we see — no on-screen text (added by the assembly)
  narration: string; // what the off-camera voice says ("" = no voice)
  language: string; // human name of the narration language, e.g. "español"
  aspectRatio: AspectRatio;
  durationSeconds: number; // already clamped with provider.clampDuration()
};

export type VideoGenResult = {
  data: Buffer;
  mimeType: string;
};

export type VideoGenContext = {
  apiKey: string;
  model: string;
  signal?: AbortSignal;
};

export type KeyCheck = { status: "ok" | "invalid" | "unknown"; message?: string };

// Which saved key a provider runs on. Since 2026-12-08 AI video is Claude
// (prompts) + Higgsfield (clips) only; Gemini Omni, the OpenAI still +
// camera-motion provider and fal.ai were removed. A new provider adds its
// key source here.
export type KeySource = "higgsfield";

export interface VideoGenProvider {
  id: string;
  label: string;
  keySource: KeySource;
  // One line for the scene picker and Settings: what it's good at.
  strengths: string;
  // True motion from a video model; false = a still image with camera
  // movement (cheaper, faithful to products, can't show action).
  realMotion: boolean;
  // Used when the business leaves the model empty. Overridable per server
  // with VIDEO_AI_DEFAULT_MODEL_<ID> (e.g. VIDEO_AI_DEFAULT_MODEL_FAL).
  defaultModel: string;
  // Shown as suggestions; any model id the provider accepts can be typed.
  suggestedModels: { id: string; label: string }[];
  clampDuration(seconds: number, model: string): number;
  // What this request will cost (USD), or null if the provider can't say.
  // It's what the business is charged (lib/credits.ts).
  estimateUsd(req: VideoGenRequest, ctx: VideoGenContext): Promise<number | null>;
  generate(req: VideoGenRequest, ctx: VideoGenContext): Promise<VideoGenResult>;
}

// Thrown for problems the owner can fix (bad key, blocked prompt, quota):
// the message is shown on the take as-is. `account` = a problem of the
// provider's account (key, balance, model): only its owner can fix it.
export class VideoGenError extends Error {
  constructor(
    message: string,
    readonly account = false
  ) {
    super(message);
  }
}

// On the platform's key, account problems are ours: logged, and the client
// only sees that it failed and wasn't charged.
export function clientVideoError(err: unknown): unknown {
  if (!(err instanceof VideoGenError) || !err.account) return err;
  console.error("[higgsfield] platform account:", err.message);
  return new VideoGenError("No pudimos generar esto ahora. Tus créditos volvieron a tu saldo; intenta de nuevo en unos minutos.");
}
