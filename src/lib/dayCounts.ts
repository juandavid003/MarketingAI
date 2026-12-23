// The last `days` days up to `now` (UTC), with 0 where nothing happened.
export function fillDays(counts: Map<string, number>, days: number, now: Date): { label: string; value: number }[] {
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - days + 1 + i));
    return {
      label: d.toLocaleDateString("es", { day: "numeric", month: "short", timeZone: "UTC" }),
      value: counts.get(d.toISOString().slice(0, 10)) ?? 0,
    };
  });
}
