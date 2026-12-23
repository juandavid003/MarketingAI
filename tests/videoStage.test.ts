import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { VideoStage } from "@/app/(marketing)/landing/VideoStage";

const render = (video: Parameters<typeof VideoStage>[0]["video"]) => renderToStaticMarkup(createElement(VideoStage, { video }));

describe("the landing's explainer video", () => {
  it("without a video, the tour goes first and the place is announced", () => {
    const html = render(null);
    expect(html).toContain("Video (muy pronto)");
    expect(html).toContain("Aprende tu negocio");
  });
  it("YouTube: shows first, and loads nothing from YouTube before the click", () => {
    const html = render({ kind: "youtube", id: "19g66ezsKAg" });
    expect(html).toContain("Mira cómo funciona");
    expect(html).not.toContain("youtube-nocookie.com");
  });
  it("a file plays with the browser's controls", () => {
    expect(render({ kind: "file", src: "https://cdn.example.com/a.mp4" })).toMatch(/<video[^>]*controls/);
  });
});
