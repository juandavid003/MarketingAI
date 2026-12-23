import { describe, expect, it } from "vitest";
import { orderFor, parseLandingVideo } from "@/lib/landing";
import { CREDIT_PACKS } from "@/lib/plan";

const PLAN = { priceCents: 14_900, creditsUsd: 40 };

describe("price for the videos wanted", () => {
  it("the plan alone covers its 7 videos", () => {
    expect(orderFor(7, PLAN, CREDIT_PACKS)).toEqual({ totalCents: 14_900, packs: [], videos: 7 });
  });
  it("adds the cheapest packs, never fewer videos than asked", () => {
    expect(orderFor(8, PLAN, CREDIT_PACKS).totalCents).toBe(17_400); // one $25
    expect(orderFor(14, PLAN, CREDIT_PACKS).totalCents).toBe(19_900); // one $50
    expect(orderFor(23, PLAN, CREDIT_PACKS).totalCents).toBe(24_900); // one $100
    for (let v = 7; v <= 39; v++) {
      const o = orderFor(v, PLAN, CREDIT_PACKS);
      expect(o.videos).toBeGreaterThanOrEqual(v);
      expect(o.totalCents).toBe(14_900 + o.packs.reduce((s, p) => s + p.pack.priceCents * p.count, 0));
    }
  });
});

describe("explainer video link", () => {
  it("accepts YouTube links and direct files", () => {
    const yt = { kind: "youtube", id: "19g66ezsKAg" };
    for (const u of ["https://youtu.be/19g66ezsKAg?si=x", "https://www.youtube.com/watch?v=19g66ezsKAg", "https://youtube.com/shorts/19g66ezsKAg"])
      expect(parseLandingVideo(u)).toEqual(yt);
    expect(parseLandingVideo("https://cdn.example.com/a.mp4")).toEqual({ kind: "file", src: "https://cdn.example.com/a.mp4" });
  });
  it("rejects anything else", () => {
    for (const u of ["", null, "hola", "javascript:alert(1)//.mp4", "http://x.com/a.mp4", "https://evil.com/watch?v=19g66ezsKAg", "https://youtu.be/a%22onload"])
      expect(parseLandingVideo(u)).toBeNull();
  });
});
