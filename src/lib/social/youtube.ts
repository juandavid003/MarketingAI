// YouTube Shorts: Google OAuth (offline, refresh token) + YouTube Data API v3
// resumable upload. A vertical video of 3 minutes or less is a Short; the
// title also carries #Shorts.
// https://developers.google.com/youtube/v3/guides/using_resumable_upload_protocol
//
// Needs GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET (a Google Cloud project with
// YouTube Data API v3 on). Until Google audits the project, uploads stay
// private; set YOUTUBE_PRIVACY=public once it's approved.

import { PermanentPublishError } from "@/lib/publishErrors";

export const YOUTUBE_SCOPES = [
  "https://www.googleapis.com/auth/youtube.upload",
  "https://www.googleapis.com/auth/youtube.readonly",
].join(" ");

export function youtubeConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function youtubeAuthUrl(state: string, redirectUri: string): string {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID ?? "");
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", YOUTUBE_SCOPES);
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent"); // always returns a refresh token
  url.searchParams.set("include_granted_scopes", "true");
  url.searchParams.set("state", state);
  return url.toString();
}

export type GoogleToken = { access_token: string; expires_in: number; refresh_token?: string; scope?: string };

async function tokenRequest(params: Record<string, string>): Promise<GoogleToken> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID ?? "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      ...params,
    }),
    signal: AbortSignal.timeout(30_000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.access_token) {
    const message = json.error_description || json.error || `HTTP ${res.status}`;
    throw new PermanentPublishError(`Google no autorizó la conexión: ${message}. Vuelve a conectar YouTube.`);
  }
  return json as GoogleToken;
}

export function exchangeYouTubeCode(code: string, redirectUri: string) {
  return tokenRequest({ code, grant_type: "authorization_code", redirect_uri: redirectUri });
}

export function refreshYouTubeToken(refreshToken: string) {
  return tokenRequest({ refresh_token: refreshToken, grant_type: "refresh_token" });
}

async function googleError(res: Response, what: string): Promise<Error> {
  const json = await res.json().catch(() => ({}));
  const reason: string = json?.error?.errors?.[0]?.reason ?? "";
  const message: string = json?.error?.message ?? `HTTP ${res.status}`;
  if (res.status === 401 || reason === "forbidden" || reason === "insufficientPermissions") {
    return new PermanentPublishError(`YouTube rechazó ${what}: ${message}. Vuelve a conectar YouTube desde Conexiones.`);
  }
  if (reason === "quotaExceeded" || reason === "uploadLimitExceeded") {
    return new PermanentPublishError(`YouTube: se alcanzó el límite diario de subidas (${reason}). Reintenta mañana.`);
  }
  if (reason === "youtubeSignupRequired") {
    return new PermanentPublishError("Esta cuenta de Google no tiene canal de YouTube. Crea el canal y vuelve a conectar.");
  }
  return new Error(`YouTube: ${message}`);
}

export async function fetchYouTubeChannel(
  token: string
): Promise<{ id: string; title: string; handle: string | null; avatarUrl: string | null }> {
  const res = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw await googleError(res, "la conexión");
  const json = await res.json();
  const channel = json.items?.[0];
  if (!channel) throw new PermanentPublishError("Esta cuenta de Google no tiene canal de YouTube. Crea el canal y vuelve a conectar.");
  return {
    id: channel.id,
    title: channel.snippet?.title ?? "YouTube",
    handle: channel.snippet?.customUrl ? String(channel.snippet.customUrl).replace(/^@/, "") : null,
    avatarUrl: channel.snippet?.thumbnails?.default?.url ?? null,
  };
}

// YouTube refuses < and > in titles and descriptions; titles max 100 chars.
const clean = (s: string) => s.replace(/[<>]/g, "").trim();

export function shortsTitle(title: string | null, caption: string): string {
  const base =
    clean(title ?? "") ||
    clean(caption.split("\n").find((l) => l.replace(/#\S+/g, "").trim()) ?? "").replace(/#\S+/g, "").trim() ||
    "Nuevo video";
  const withTag = /#shorts/i.test(base) ? base : `${base} #Shorts`;
  if (withTag.length <= 100) return withTag;
  return `${base.slice(0, 100 - " #Shorts".length - 1).trimEnd()}… #Shorts`.slice(0, 100);
}

export async function uploadYouTubeShort(
  token: string,
  video: Buffer,
  input: { title: string; description: string }
): Promise<{ videoId: string; permalink: string }> {
  const privacyStatus = ["public", "unlisted", "private"].includes(process.env.YOUTUBE_PRIVACY ?? "")
    ? process.env.YOUTUBE_PRIVACY!
    : "private";
  const init = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json; charset=UTF-8",
      "X-Upload-Content-Length": String(video.length),
      "X-Upload-Content-Type": "video/mp4",
    },
    body: JSON.stringify({
      snippet: { title: input.title, description: clean(input.description).slice(0, 5000), categoryId: "22" },
      status: { privacyStatus, selfDeclaredMadeForKids: false },
    }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!init.ok) throw await googleError(init, "la subida");
  const location = init.headers.get("location");
  if (!location) throw new Error("YouTube no devolvió la dirección de subida.");

  const upload = await fetch(location, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "video/mp4", "Content-Length": String(video.length) },
    body: new Uint8Array(video),
    signal: AbortSignal.timeout(15 * 60_000),
  });
  if (!upload.ok) throw await googleError(upload, "el video");
  const json = await upload.json();
  if (!json.id) throw new Error("YouTube no devolvió el id del video.");
  return { videoId: json.id, permalink: `https://www.youtube.com/shorts/${json.id}` };
}
