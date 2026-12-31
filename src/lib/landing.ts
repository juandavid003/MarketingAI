// The landing page's rules. Pure (no I/O), unit-tested in
// tests/landing.test.ts; the components in app/(marketing)/landing draw it.

// ---------------------------------------------------------------------------
// The explainer video (set in /admin)
// ---------------------------------------------------------------------------

export type LandingVideo = { kind: "youtube"; id: string } | { kind: "file"; src: string };

// A YouTube link (public or unlisted) or a direct .mp4/.webm over https.
export function parseLandingVideo(raw: string | null | undefined): LandingVideo | null {
  const text = raw?.trim();
  if (!text) return null;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.replace(/^(www|m)\./, "");
  if (host === "youtu.be" || host === "youtube.com" || host === "youtube-nocookie.com") {
    const path = url.pathname.split("/").filter(Boolean);
    const id = host === "youtu.be" ? path[0] : (url.searchParams.get("v") ?? (["shorts", "embed", "live"].includes(path[0]) ? path[1] : null));
    return id && /^[\w-]{11}$/.test(id) ? { kind: "youtube", id } : null;
  }
  return /\.(mp4|webm)$/i.test(url.pathname) ? { kind: "file", src: url.href } : null;
}
