import { describe, expect, it } from "vitest";
import { fillDays } from "@/lib/dayCounts";
import { change } from "@/components/app/views";

describe("figures per day", () => {
  const now = new Date("2026-03-02T23:30:00Z");
  it("covers every day up to today, with zeros, across a month end", () => {
    const days = fillDays(new Map([["2026-02-28", 4], ["2026-03-02", 1], ["2026-01-01", 9]]), 4, now);
    expect(days.map((d) => d.value)).toEqual([0, 4, 0, 1]);
    expect(days.at(-1)!.label).toContain("2");
  });
  it("compares only when there is something before", () => {
    expect(change(12, 10)).toBe(20);
    expect(change(5, 10)).toBe(-50);
    expect(change(5, 0)).toBeNull();
  });
});
