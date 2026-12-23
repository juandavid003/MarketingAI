import { describe, expect, it } from "vitest";
import { makeField, mix, pose, type Shape } from "@/lib/backdrop";

describe("landing background shapes", () => {
  it("every visible piece stays on or right by the screen, at any scroll", () => {
    for (const [w, h] of [[360, 740], [1280, 860], [2560, 1300]]) {
      const f = makeField(w, h);
      expect(f.tiles.length).toBeLessThan(1000);
      for (const shape of ["loose", "calendar", "lanes", "bars"] as Shape[])
        for (const scroll of [0, 1234, 9000])
          for (const t of f.tiles) {
            const p = pose(shape, t, f, scroll);
            if (p.alpha === 0) continue;
            expect(p.x).toBeGreaterThanOrEqual(-f.cell);
            expect(p.x).toBeLessThanOrEqual(w + f.cell);
            expect(p.y).toBeGreaterThanOrEqual(-f.cell);
            expect(p.y).toBeLessThanOrEqual(h + f.cell);
          }
    }
  });
  it("the last shape goes up", () => {
    const f = makeField(1280, 860);
    const row = f.tiles.filter((t) => t.r === 6).map((t) => pose("growth", t, f, 0));
    expect(row.at(-1)!.y).toBeLessThan(row[0].y);
  });
  it("mixes between two poses", () => {
    expect(mix({ x: 0, y: 0, turn: 0, alpha: 0 }, { x: 10, y: 20, turn: 1, alpha: 1 }, 0.5)).toEqual({ x: 5, y: 10, turn: 0.5, alpha: 0.5 });
  });
});
