import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Examples } from "@/app/(marketing)/landing/Examples";
import { VideoStage } from "@/app/(marketing)/landing/VideoStage";

const render = (video: Parameters<typeof VideoStage>[0]["video"]) => renderToStaticMarkup(createElement(VideoStage, { video }));

describe("the landing's explainer video", () => {
  it("without a video, the place is kept and points to the walkthrough", () => {
    const html = render(null);
    expect(html).toContain("llega muy pronto");
    expect(html).toContain('href="#como-funciona"');
  });
  it("YouTube: loads nothing from YouTube before the click", () => {
    const html = render({ kind: "youtube", id: "19g66ezsKAg" });
    expect(html).toContain("Mira cómo funciona");
    expect(html).not.toContain("youtube-nocookie.com");
  });
  it("a file plays with the browser's controls", () => {
    expect(render({ kind: "file", src: "https://cdn.example.com/a.mp4" })).toMatch(/<video[^>]*controls/);
  });
  it("the examples' phone offers the same video, without loading it", () => {
    const phone = (video: Parameters<typeof Examples>[0]["video"]) => renderToStaticMarkup(createElement(Examples, { video }));
    expect(phone({ kind: "youtube", id: "19g66ezsKAg" })).toContain("Reproducir el video");
    expect(phone({ kind: "youtube", id: "19g66ezsKAg" })).not.toContain("youtube-nocookie.com");
    expect(phone(null)).not.toContain("Reproducir el video");
  });
});
