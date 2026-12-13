// Adapting one post to each network WITHOUT spending AI: the script already
// has the hook, the description, the CTAs and the hashtags; each network
// only changes the order, the length, how many hashtags and the format of
// the video. Pure and deterministic (tested). When Claude wrote the texts
// per network (lib/platformCopy.ts, one call for all networks), those win.

import type { PlatformCopy } from "@/lib/platformCopy";

export type PostSource = {
  title?: string;
  hook?: string | null;
  description?: string | null;
  cta?: string | null;
  hashtags?: string[];
};

export type AdaptPlatform = "instagram" | "facebook" | "tiktok" | "youtube" | "other";

export const PLATFORM_RULES: Record<
  AdaptPlatform,
  { label: string; maxChars: number; hashtags: [number, number]; aspect: "9:16" | "4:5"; tip: string }
> = {
  instagram: {
    label: "Instagram",
    maxChars: 2200,
    hashtags: [3, 8],
    aspect: "9:16",
    tip: "La primera línea es el gancho: se corta a ~125 caracteres.",
  },
  facebook: {
    label: "Facebook",
    maxChars: 5000,
    hashtags: [0, 3],
    aspect: "4:5",
    tip: "Tono conversacional y una llamada a la acción directa; 4:5 ocupa más pantalla en el feed.",
  },
  tiktok: {
    label: "TikTok",
    maxChars: 2200,
    hashtags: [3, 5],
    aspect: "9:16",
    tip: "Texto muy corto: el video hace el trabajo. Hashtags de nicho.",
  },
  youtube: {
    label: "YouTube Shorts",
    maxChars: 5000,
    hashtags: [2, 4],
    aspect: "9:16",
    tip: "Título de máximo 70 caracteres con la palabra clave al inicio.",
  },
  other: { label: "Otra red", maxChars: 2200, hashtags: [0, 5], aspect: "9:16", tip: "" },
};

export function asAdaptPlatform(platform: string): AdaptPlatform {
  return platform in PLATFORM_RULES ? (platform as AdaptPlatform) : "other";
}

function clean(s: string | null | undefined): string {
  return (s ?? "").replace(/\r/g, "").trim();
}

// Cut at a word boundary, never mid-word, with an ellipsis when cut.
export function clip(text: string, max: number): string {
  const t = text.trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.-]+$/, "")}…`;
}

function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?¡¿])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    const t = raw.replace(/\s+/g, "");
    if (!t) continue;
    const tag = t.startsWith("#") ? t : `#${t}`;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
  }
  return out;
}

// Hashtags written inside a caption (uploaded videos have no script).
export function splitHashtags(text: string): { body: string; hashtags: string[] } {
  const hashtags = text.match(/#[\p{L}\p{N}_]+/gu) ?? [];
  const body = text
    .replace(/#[\p{L}\p{N}_]+/gu, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { body, hashtags };
}

export function adaptCopy(source: PostSource, platform: string): PlatformCopy {
  const p = asAdaptPlatform(platform);
  const rules = PLATFORM_RULES[p];
  const hook = clean(source.hook);
  const description = clean(source.description);
  const cta = clean(source.cta);
  const tags = normalizeTags(source.hashtags ?? []).slice(0, rules.hashtags[1]);
  // The description often repeats the hook: don't say it twice.
  const body = hook && description.toLowerCase().startsWith(hook.toLowerCase()) ? description.slice(hook.length).trim() : description;

  let caption: string;
  let titulo = "";
  switch (p) {
    case "instagram":
      caption = [hook && clip(hook, 125), body, cta].filter(Boolean).join("\n\n");
      break;
    case "facebook":
      caption = [hook, body, cta].filter(Boolean).join("\n\n");
      break;
    case "tiktok": {
      const first = hook || sentences(body)[0] || "";
      caption = [first, cta].filter(Boolean).join(" ");
      if (caption.length > 150) caption = clip(first, 150);
      break;
    }
    case "youtube": {
      titulo = clip(hook || clean(source.title) || sentences(body)[0] || "", 70);
      caption = [sentences(body).slice(0, 2).join(" "), cta].filter(Boolean).join("\n\n");
      break;
    }
    default:
      caption = [hook, body, cta].filter(Boolean).join("\n\n");
  }

  const tagsText = tags.join(" ");
  const room = rules.maxChars - (tagsText ? tagsText.length + 2 : 0);
  return {
    plataforma: p,
    titulo,
    caption: clip(caption, Math.max(50, room)),
    hashtags: tags,
    nota: rules.tip,
  };
}

// The text to paste: caption + hashtags (YouTube's title goes apart).
export function copyText(copy: Pick<PlatformCopy, "caption" | "hashtags">): string {
  return [copy.caption, copy.hashtags.join(" ")].filter((s) => s.trim()).join("\n\n");
}

// A caption typed by hand never goes over the network's limit.
export function fitCaption(text: string, platform: string): string {
  return clip(text, PLATFORM_RULES[asAdaptPlatform(platform)].maxChars);
}

export type AdaptedCopy = PlatformCopy & { source: "claude" | "auto" };

// For each network: Claude's text if it was written, else the free
// adaptation of the script.
export function copyForPlatforms(source: PostSource, claudeCopy: PlatformCopy[], platforms: string[]): AdaptedCopy[] {
  return platforms.map((platform) => {
    const written = claudeCopy.find((c) => c.plataforma === platform);
    return written ? { ...written, source: "claude" as const } : { ...adaptCopy(source, platform), source: "auto" as const };
  });
}

// Which video format fits each destination best.
export function bestVersionFor<V extends { id: string; label: string }>(versions: V[], platform: string): V | null {
  const aspect = PLATFORM_RULES[asAdaptPlatform(platform)].aspect;
  return versions.find((v) => v.label.includes(aspect)) ?? versions.find((v) => v.label.includes("9:16")) ?? null;
}
