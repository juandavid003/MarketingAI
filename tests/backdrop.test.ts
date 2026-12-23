import { describe, expect, it } from "vitest";
import { blend, lineY, makeRiders, riderAt, type Shape } from "@/lib/backdrop";

const US = Array.from({ length: 21 }, (_, i) => i / 20);

describe("landing background lines", () => {
  it("every line stays on or right by the screen, at any scroll", () => {
    for (const shape of ["waves", "ribbon", "steps", "lanes", "growth"] as Shape[])
      for (const phase of [0, 1.7, 22])
        for (const v of [0, 0.33, 0.8, 1])
          for (const u of US) {
            const y = lineY(shape, v, u, phase);
            expect(y).toBeGreaterThan(-0.15);
            expect(y).toBeLessThan(1.15);
          }
  });
  it("the last shape goes up", () => {
    for (const v of [0, 0.5, 1]) expect(lineY("growth", v, 1, 0)).toBeLessThan(lineY("growth", v, 0, 0) - 0.2);
  });
  it("changes shape from left to right, completely", () => {
    expect(blend(0.5, 0)).toBeGreaterThan(blend(0.5, 1));
    for (const u of [0, 1]) {
      expect(blend(0, u)).toBe(0);
      expect(blend(1, u)).toBe(1);
    }
  });
  it("riders stay on their line at any scroll", () => {
    for (const r of makeRiders(16, 30)) {
      expect(r.line).toBeGreaterThanOrEqual(0);
      expect(r.line).toBeLessThan(30);
      for (const s of [0, 5000, 90000]) {
        expect(riderAt(r, s)).toBeGreaterThanOrEqual(-0.05);
        expect(riderAt(r, s)).toBeLessThanOrEqual(1.05);
      }
    }
  });
});
