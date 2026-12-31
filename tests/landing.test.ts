import { describe, expect, it } from "vitest";
import { parseLandingVideo } from "@/lib/landing";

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
