import { describe, expect, it } from "vitest";
import { drawnAt, makeRail, railPath } from "@/lib/backdrop";

describe("the landing's background line", () => {
  const rail = makeRail(1280, 28, [900, 1900, 5400, 6400], 6500);

  it("joins the sections by the margins and ends in the middle", () => {
    expect(rail.points.map((p) => p.x)).toEqual([640, 28, 28, 1252, 1252, 28, 28, 640, 640]);
    expect(rail.points.at(-1)).toEqual({ x: 640, y: 6500 });
  });
  it("only moves forward with the scroll, from nothing to complete", () => {
    expect(drawnAt(rail, 0)).toBe(0);
    let last = 0;
    for (let y = 0; y < 7000; y += 25) {
      const at = drawnAt(rail, y);
      expect(at).toBeGreaterThanOrEqual(last);
      last = at;
    }
    expect(last).toBe(rail.total);
  });
  it("draws a valid path also when sections are very close", () => {
    const tight = makeRail(360, 7, [100, 110, 115, 120], 121);
    expect(railPath(tight)).not.toMatch(/NaN|Infinity/);
    expect(drawnAt(tight, 5000)).toBe(tight.total);
  });
});
