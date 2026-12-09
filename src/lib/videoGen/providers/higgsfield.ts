import { VideoGenError, type KeyCheck, type VideoGenProvider, type VideoGenRequest } from "../types";
import { clamp, download, readError, sleep } from "../http";
import { promptWithNarration } from "../prompt";

// Higgsfield: one key for many video models (Seedance, Kling, Happy Horse…)
// behind the same request API. Model = the endpoint path, so changing model
// is a Settings change. Client's own key, stored as "KEY_ID:KEY_SECRET".
// Docs (2026-12): https://docs.higgsfield.ai/docs/api-reference/overview
//   POST https://api.higgsfield.ai/<model-path>   (top-level JSON body)
//   → { status, request_id, status_url, cancel_url }
//   GET status_url → status queued | in_progress | completed | failed | nsfw | canceled,
//   video at video.url when completed. Files are kept 7 days: we download.

const API = "https://api.higgsfield.ai";
const WHO = "Higgsfield";

type Submit = { request_id?: string; status_url?: string };
type Status = {
  status: "queued" | "in_progress" | "completed" | "failed" | "nsfw" | "canceled";
  error?: string;
  video?: { url?: string };
  images?: { url?: string }[];
};

// Each model family takes slightly different fields; Higgsfield validates
// strictly (additionalProperties: false on Seedance), so send only what the
// family documents. Unknown models get the common subset.
function familyOf(model: string): "seedance" | "kling3" | "kling" | "happyhorse" | "ltx" | "hailuo" | "other" {
  if (/seedance/.test(model)) return "seedance";
  if (/kling-video\/v3/.test(model)) return "kling3";
  if (/kling-video/.test(model)) return "kling";
  if (/happy-horse/.test(model)) return "happyhorse";
  if (/ltx/.test(model)) return "ltx";
  if (/hailuo/.test(model)) return "hailuo";
  return "other";
}

function durationFor(model: string, seconds: number): number {
  switch (familyOf(model)) {
    case "seedance":
      return clamp(seconds, 4, 15);
    case "kling":
      return seconds > 7 ? 10 : 5;
    case "hailuo":
      return seconds > 8 ? 10 : 6;
    case "ltx":
      return seconds > 9 ? 10 : seconds > 7 ? 8 : 6;
    default:
      return clamp(seconds, 3, 15);
  }
}

export function higgsfieldBody(req: VideoGenRequest, model: string): Record<string, unknown> {
  const prompt = promptWithNarration(req);
  const base = { prompt, duration: req.durationSeconds, aspect_ratio: req.aspectRatio };
  switch (familyOf(model)) {
    case "seedance":
      return { ...base, resolution: "720p", generate_audio: true };
    case "kling3":
      return { ...base, sound: "on" };
    case "happyhorse":
      return { ...base, resolution: "1080p" };
    case "ltx":
      return { ...base, generate_audio: true };
    default:
      return base;
  }
}

export const higgsfieldProvider: VideoGenProvider = {
  id: "higgsfield",
  label: "Higgsfield (Seedance, Kling y otros)",
  keySource: "higgsfield",
  strengths:
    "Video cinematográfico con movimiento real y voz propia; varios modelos (Seedance, Kling) con una sola key. Bueno para reels con acción.",
  realMotion: true,
  defaultModel: "bytedance/seedance-2.0/text-to-video",
  suggestedModels: [
    { id: "bytedance/seedance-2.0/text-to-video", label: "Seedance 2.0 (4–15 s, con sonido)" },
    { id: "kling-video/v3.0/pro/text-to-video", label: "Kling 3.0 Pro (3–15 s, personas y manos)" },
    { id: "kling-video/v3.0/std/text-to-video", label: "Kling 3.0 Standard (más barato)" },
    { id: "alibaba/happy-horse/v1.1/text-to-video", label: "Happy Horse 1.1 (1080p, sin sonido)" },
  ],

  clampDuration: (seconds, model) => durationFor(model, seconds),

  estimateUsd: (req, { apiKey, model, signal }) => higgsfieldEstimate(apiKey, model, higgsfieldBody(req, model), signal),

  async generate(req, { apiKey, model, signal }) {
    const status = await higgsfieldRun(apiKey, model, higgsfieldBody(req, modelPath(model)), signal);
    if (!status.video?.url) throw new VideoGenError("Higgsfield terminó pero no devolvió un video.");
    // The file URL is public (CDN): never send our key there.
    return { data: await download(status.video.url, {}, signal), mimeType: "video/mp4" };
  },
};

export function modelPath(model: string): string {
  const path = model.trim().replace(/^\/+/, "");
  const validPath = /^[A-Za-z0-9_.-]+(\/[A-Za-z0-9_.-]+)+$/.test(path) && !path.split("/").some((part) => /^\.+$/.test(part));
  if (!validPath) {
    throw new VideoGenError(`"${model}" no parece un modelo de Higgsfield (ej. bytedance/seedance-2.0/text-to-video).`);
  }
  return path;
}

// POST /estimate/<model> with the same body → { usd: "0.094" }: the price
// for this account. null when Higgsfield can't say (never blocks the work).
export async function higgsfieldEstimate(
  apiKey: string,
  model: string,
  body: Record<string, unknown>,
  signal?: AbortSignal
): Promise<number | null> {
  try {
    const res = await fetch(`${API}/estimate/${modelPath(model)}`, {
      method: "POST",
      headers: { Authorization: `Key ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: signal ?? AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { usd?: string | number };
    const usd = Number(json.usd);
    return Number.isFinite(usd) && usd >= 0 ? usd : null;
  } catch {
    return null;
  }
}

// Submit → poll until done. Shared by video (video.url) and image
// (images[0].url) models.
export async function higgsfieldRun(
  apiKey: string,
  model: string,
  body: Record<string, unknown>,
  signal?: AbortSignal
): Promise<Status> {
  const path = modelPath(model);
  const auth = { Authorization: `Key ${apiKey}` };

  const submit = await fetch(`${API}/${path}`, {
    method: "POST",
    headers: { ...auth, "content-type": "application/json" },
    body: JSON.stringify(body),
    signal,
    cache: "no-store",
  });
  if (!submit.ok) throw await higgsfieldError(submit);
  const job = (await submit.json()) as Submit;
  if (!job.request_id) throw new VideoGenError("Higgsfield no aceptó la solicitud (no devolvió un id).");
  const statusUrl = job.status_url?.startsWith(`${API}/`) ? job.status_url : `${API}/requests/${encodeURIComponent(job.request_id)}/status`;

  // Backoff recommended by the docs: 2 s growing ×1.5 up to 10 s.
  let wait = 2_000;
  for (;;) {
    await sleep(wait, signal);
    wait = Math.min(10_000, Math.round(wait * 1.5));
    const res = await fetch(statusUrl, { headers: auth, signal, cache: "no-store" });
    if (res.status >= 500) continue; // transient; status GETs are safe to retry
    if (!res.ok) throw await higgsfieldError(res);
    const status = (await res.json()) as Status;
    if (status.status === "queued" || status.status === "in_progress") continue;
    if (status.status === "nsfw") {
      throw new VideoGenError("Higgsfield bloqueó la solicitud por contenido sensible. Cambia la descripción y vuelve a intentar (no se cobra).");
    }
    if (status.status === "failed") {
      throw new VideoGenError(`Higgsfield no pudo generarlo${status.error ? `: ${status.error}` : ""}. No se cobra.`);
    }
    if (status.status === "canceled") throw new VideoGenError("La generación se canceló en Higgsfield.");
    return status;
  }
}

// 403 means two things on Higgsfield: no balance, or a disabled/expired key.
async function higgsfieldError(res: Response): Promise<VideoGenError> {
  if (res.status === 403) {
    const body = (await res.clone().json().catch(() => null)) as { code?: string; detail?: unknown } | null;
    const detail = typeof body?.detail === "string" ? body.detail : JSON.stringify(body?.detail ?? "");
    if (/balance|fund|credit/i.test(detail)) {
      return new VideoGenError("Tu cuenta de Higgsfield no tiene saldo suficiente. Recárgala y vuelve a intentar.");
    }
    if (body?.code === "api_key_expired" || body?.code === "api_key_disabled") {
      return new VideoGenError("La API key de Higgsfield está vencida o desactivada. Crea otra en su consola.");
    }
  }
  if (res.status === 404) {
    return new VideoGenError("Higgsfield no encontró ese modelo para tu cuenta. Revisa el modelo en Negocio → Inteligencia artificial.");
  }
  return readError(res, WHO);
}

// Higgsfield's key is an id and a secret. Accept them pasted together
// ("id:secret") or separately; null if one half is missing.
export function joinHiggsfieldKey(id: string, secret: string): string | null {
  const a = id.trim();
  const b = secret.trim();
  if (!b && /^[^:\s]{4,}:[^:\s]{8,}$/.test(a)) return a;
  if (!a || !b || /[:\s]/.test(a) || /\s/.test(b)) return null;
  return `${a}:${b}`;
}

// No "who am I" endpoint: the status of a request that doesn't exist
// answers 401 for a bad key and 404 for a good one.
export async function checkHiggsfieldKey(apiKey: string): Promise<KeyCheck> {
  try {
    const res = await fetch(`${API}/requests/00000000-0000-0000-0000-000000000000/status`, {
      headers: { Authorization: `Key ${apiKey}` },
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    if (res.status === 401) return { status: "invalid", message: "Higgsfield rechazó la key. Revisa el ID y el secreto." };
    if (res.status === 403) {
      const body = (await res.json().catch(() => null)) as { code?: string } | null;
      if (body?.code === "api_key_expired" || body?.code === "api_key_disabled") {
        return { status: "invalid", message: "Esa key de Higgsfield está vencida o desactivada." };
      }
      return { status: "unknown", message: "Higgsfield respondió 403 (¿sin saldo?); guardamos la key igual." };
    }
    if (res.ok || res.status === 404 || res.status === 400 || res.status === 422) return { status: "ok" };
    return { status: "unknown", message: `Higgsfield respondió ${res.status}; guardamos la key sin verificar.` };
  } catch {
    return { status: "unknown", message: "No pudimos contactar a Higgsfield para verificar la key; la guardamos igual." };
  }
}
