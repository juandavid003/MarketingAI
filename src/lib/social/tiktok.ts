// TikTok: Login Kit (OAuth v2) + Content Posting API, direct post.
//   1. POST /v2/post/publish/creator_info/query/ → privacy options allowed
//   2. POST /v2/post/publish/video/init/ (FILE_UPLOAD) → publish_id + upload_url
//   3. PUT the file to upload_url in chunks (Content-Range)
//   4. POST /v2/post/publish/status/fetch/ until PUBLISH_COMPLETE
// https://developers.tiktok.com/doc/content-posting-api-reference-direct-post
//
// Needs TIKTOK_CLIENT_KEY / TIKTOK_CLIENT_SECRET (an app with Login Kit and
// Content Posting API, scopes user.info.basic, video.publish). Until TikTok
// audits the app, posts can only be private (SELF_ONLY): set
// TIKTOK_AUDITED=true once it's approved to post publicly.

import { PermanentPublishError } from "@/lib/publishErrors";

const API = "https://open.tiktokapis.com";
export const TIKTOK_SCOPES = "user.info.basic,video.publish";

export function tiktokConfigured(): boolean {
  return Boolean(process.env.TIKTOK_CLIENT_KEY && process.env.TIKTOK_CLIENT_SECRET);
}

export function tiktokAuthUrl(state: string, redirectUri: string): string {
  const url = new URL("https://www.tiktok.com/v2/auth/authorize/");
  url.searchParams.set("client_key", process.env.TIKTOK_CLIENT_KEY ?? "");
  url.searchParams.set("scope", TIKTOK_SCOPES);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("state", state);
  return url.toString();
}

export type TikTokToken = {
  access_token: string;
  expires_in: number;
  open_id: string;
  refresh_token: string;
  refresh_expires_in: number;
  scope: string;
};

async function tokenRequest(params: Record<string, string>): Promise<TikTokToken> {
  const res = await fetch(`${API}/v2/oauth/token/`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_key: process.env.TIKTOK_CLIENT_KEY ?? "",
      client_secret: process.env.TIKTOK_CLIENT_SECRET ?? "",
      ...params,
    }),
    signal: AbortSignal.timeout(30_000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error || !json.access_token) {
    const message = json.error_description || json.error || `HTTP ${res.status}`;
    throw new PermanentPublishError(`TikTok no autorizó la conexión: ${message}. Vuelve a conectar TikTok.`);
  }
  return json as TikTokToken;
}

export function exchangeTikTokCode(code: string, redirectUri: string) {
  return tokenRequest({ code, grant_type: "authorization_code", redirect_uri: redirectUri });
}

export function refreshTikTokToken(refreshToken: string) {
  return tokenRequest({ refresh_token: refreshToken, grant_type: "refresh_token" });
}

const AUTH_ERRORS = new Set([
  "access_token_invalid",
  "scope_not_authorized",
  "scope_permission_missed",
  "unaudited_client_can_only_post_to_private_accounts",
  "privacy_level_option_mismatch",
  "url_ownership_unverified",
  "spam_risk_user_banned_from_posting",
]);

async function api<T>(path: string, token: string, body?: unknown, method = "POST"): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(60_000),
  });
  const json = await res.json().catch(() => ({}));
  const code: string = json?.error?.code ?? (res.ok ? "ok" : `http_${res.status}`);
  if (code !== "ok") {
    const message = json?.error?.message || code;
    if (AUTH_ERRORS.has(code) || res.status === 401) {
      const hint =
        code === "unaudited_client_can_only_post_to_private_accounts"
          ? " Mientras TikTok aprueba la app, la cuenta debe ser privada."
          : " Vuelve a conectar TikTok desde Conexiones.";
      throw new PermanentPublishError(`TikTok rechazó la publicación (${code}): ${message}.${hint}`);
    }
    throw new Error(`TikTok: ${message} (${code})`);
  }
  return json.data as T;
}

export async function fetchTikTokUser(token: string): Promise<{ openId: string; displayName: string; avatarUrl: string | null }> {
  const data = await api<{ user: { open_id: string; display_name?: string; avatar_url?: string } }>(
    "/v2/user/info/?fields=open_id,display_name,avatar_url",
    token,
    undefined,
    "GET"
  );
  return { openId: data.user.open_id, displayName: data.user.display_name || "TikTok", avatarUrl: data.user.avatar_url ?? null };
}

export type CreatorInfo = {
  creator_username?: string;
  creator_nickname?: string;
  privacy_level_options?: string[];
  max_video_post_duration_sec?: number;
};

export function fetchCreatorInfo(token: string): Promise<CreatorInfo> {
  return api<CreatorInfo>("/v2/post/publish/creator_info/query/", token, {});
}

// Chunking rules: one chunk up to 64 MB; else 10 MB chunks, the last one
// carrying the remainder.
const MB = 1024 * 1024;
export function chunkPlan(size: number): { chunkSize: number; count: number } {
  if (size <= 64 * MB) return { chunkSize: size, count: 1 };
  const chunkSize = 10 * MB;
  return { chunkSize, count: Math.floor(size / chunkSize) };
}

export function pickPrivacy(options: string[] | undefined): string {
  const allowed = options?.length ? options : ["SELF_ONLY"];
  if (process.env.TIKTOK_AUDITED !== "true") return allowed.includes("SELF_ONLY") ? "SELF_ONLY" : allowed[0];
  return allowed.includes("PUBLIC_TO_EVERYONE") ? "PUBLIC_TO_EVERYONE" : allowed[0];
}

export async function publishTikTokVideo(token: string, video: Buffer, caption: string): Promise<{ publishId: string }> {
  const creator = await fetchCreatorInfo(token);
  const { chunkSize, count } = chunkPlan(video.length);
  const init = await api<{ publish_id: string; upload_url: string }>("/v2/post/publish/video/init/", token, {
    post_info: {
      title: caption.slice(0, 2200),
      privacy_level: pickPrivacy(creator.privacy_level_options),
      disable_comment: false,
      disable_duet: false,
      disable_stitch: false,
    },
    source_info: { source: "FILE_UPLOAD", video_size: video.length, chunk_size: chunkSize, total_chunk_count: count },
  });

  for (let i = 0; i < count; i++) {
    const start = i * chunkSize;
    const end = i === count - 1 ? video.length : start + chunkSize;
    const res = await fetch(init.upload_url, {
      method: "PUT",
      headers: {
        "Content-Type": "video/mp4",
        "Content-Length": String(end - start),
        "Content-Range": `bytes ${start}-${end - 1}/${video.length}`,
      },
      body: new Uint8Array(video.subarray(start, end)),
      signal: AbortSignal.timeout(5 * 60_000),
    });
    if (!res.ok) throw new Error(`TikTok no recibió el video (HTTP ${res.status}).`);
  }
  return { publishId: init.publish_id };
}

export type TikTokStatus = "PROCESSING_UPLOAD" | "PROCESSING_DOWNLOAD" | "SEND_TO_USER_INBOX" | "PUBLISH_COMPLETE" | "FAILED";

export async function tiktokPublishStatus(
  token: string,
  publishId: string
): Promise<{ status: TikTokStatus; failReason: string | null; postId: string | null }> {
  const data = await api<{ status: TikTokStatus; fail_reason?: string; publicaly_available_post_id?: (string | number)[] }>(
    "/v2/post/publish/status/fetch/",
    token,
    { publish_id: publishId }
  );
  const postId = data.publicaly_available_post_id?.[0];
  return { status: data.status, failReason: data.fail_reason ?? null, postId: postId != null ? String(postId) : null };
}

export function tiktokPermalink(handle: string | null, postId: string | null): string | null {
  if (!postId) return handle ? `https://www.tiktok.com/@${handle}` : null;
  return `https://www.tiktok.com/@${handle ?? "_"}/video/${postId}`;
}
