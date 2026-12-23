// The content calendar without the AI: formats, networks, states and dates.
// No server code here, so the landing page and client components can use it.

export const FORMATS = [
  { value: "reel", label: "Reel / video corto", color: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200" },
  { value: "carousel", label: "Carrusel", color: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200" },
  { value: "story", label: "Historia", color: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200" },
  { value: "post", label: "Post (imagen)", color: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200" },
  { value: "video", label: "Video largo", color: "bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-200" },
  { value: "live", label: "En vivo", color: "bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-900/40 dark:text-fuchsia-200" },
] as const;
export type ContentFormat = (typeof FORMATS)[number]["value"];

export const PLAN_STATUSES = [
  { value: "idea", label: "Idea" },
  { value: "planned", label: "Planificado" },
  { value: "producing", label: "En producción" },
  { value: "ready", label: "Listo para publicar" },
  { value: "published", label: "Publicado" },
] as const;

export const PLAN_PLATFORMS = [
  { value: "instagram", label: "Instagram" },
  { value: "facebook", label: "Facebook" },
  { value: "tiktok", label: "TikTok" },
  { value: "youtube", label: "YouTube" },
  { value: "other", label: "Otra" },
] as const;

export const formatInfo = (v: string) => FORMATS.find((f) => f.value === v) ?? FORMATS[3];
export const statusLabel = (v: string) => PLAN_STATUSES.find((s) => s.value === v)?.label ?? v;
export const platformLabel = (v: string) => PLAN_PLATFORMS.find((p) => p.value === v)?.label ?? v;

export function isFormat(v: string): v is ContentFormat {
  return FORMATS.some((f) => f.value === v);
}

// ---------------------------------------------------------------------------
// Dates: a plan item's day is stored at 12:00 UTC so it never shifts a day
// when shown in another time zone.
// ---------------------------------------------------------------------------

export function dayFromIso(iso: string): Date | null {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
  // Date.UTC rolls "2026-13-01" or "02-31" over into another day: reject.
  return Number.isNaN(d.getTime()) || isoDay(d) !== iso ? null : d;
}

export function isoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * 86_400_000);
}

// Weeks (Monday first) covering a month, as ISO days: the calendar grid.
export function monthGrid(year: number, month0: number): string[][] {
  const first = new Date(Date.UTC(year, month0, 1, 12));
  const mondayOffset = (first.getUTCDay() + 6) % 7;
  let cursor = addDays(first, -mondayOffset);
  const weeks: string[][] = [];
  do {
    const week: string[] = [];
    for (let i = 0; i < 7; i++) {
      week.push(isoDay(cursor));
      cursor = addDays(cursor, 1);
    }
    weeks.push(week);
  } while (cursor.getUTCMonth() === month0);
  return weeks;
}

export function parseMonth(raw: string | undefined, today = new Date()): { year: number; month0: number } {
  const m = raw?.match(/^(\d{4})-(\d{2})$/);
  if (m && Number(m[2]) >= 1 && Number(m[2]) <= 12) return { year: Number(m[1]), month0: Number(m[2]) - 1 };
  return { year: today.getUTCFullYear(), month0: today.getUTCMonth() };
}

export function monthKey(year: number, month0: number): string {
  const d = new Date(Date.UTC(year, month0, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function parseDetails(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
