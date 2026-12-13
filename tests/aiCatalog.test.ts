import { describe, expect, it } from "vitest";
import { resolveClaudeModel } from "@/lib/aiUsage";
import {
  CLAUDE_CHOICES,
  VIDEO_MODELS,
  campaignBundleCost,
  recommendVideoModel,
  typicalClaudeCost,
  videoClipCost,
  videoModelName,
} from "@/lib/aiCatalog";
import { recommendSceneModel } from "@/lib/videoGen/recommend";
import { priceFromDescription } from "@/lib/videoGen/providers/higgsfield";
import { resolveVideoModel, videoModelChoice } from "@/lib/videoGen";
import { higgsfieldProvider } from "@/lib/videoGen/providers/higgsfield";
import { adaptCopy, bestVersionFor, copyForPlatforms, copyText, fitCaption, splitHashtags } from "@/lib/platformAdapt";

describe("Claude per task", () => {
  it("automatic: Opus for strategy, Sonnet for writing and reviews", () => {
    for (const auto of [null, "", "auto"]) {
      expect(resolveClaudeModel(auto, "campaign")).toBe("claude-opus-5-5");
      expect(resolveClaudeModel(auto, "script")).toBe("claude-opus-5-5");
      expect(resolveClaudeModel(auto, "copy")).toBe("claude-sonnet-5-5");
      expect(resolveClaudeModel(auto, "take_review")).toBe("claude-sonnet-5-5");
    }
    expect(resolveClaudeModel(null)).toBe("claude-opus-5-5");
  });

  it("a chosen model does every task", () => {
    expect(resolveClaudeModel("claude-haiku-5-5", "campaign")).toBe("claude-haiku-5-5");
    expect(resolveClaudeModel("claude-fable-5-2", "copy")).toBe("claude-fable-5-2");
  });

  it("automatic costs less than Opus for everything and the most expensive is not recommended", () => {
    expect(campaignBundleCost("auto")).toBeLessThan(campaignBundleCost("claude-opus-5-5"));
    expect(campaignBundleCost("claude-fable-5-2")).toBeGreaterThan(campaignBundleCost("claude-opus-5-5"));
    expect(CLAUDE_CHOICES.find((c) => c.recommended)?.id).toBe("auto");
    expect(typicalClaudeCost("claude-opus-5-5", "campaign")).toBeCloseTo((10_000 * 4 + 7_000 * 20) / 1e6);
  });
});

describe("Higgsfield model per scene", () => {
  it("pays for Seedance only where there is voice", () => {
    expect(recommendVideoModel({ kind: "still", hasVoice: true }).model).toContain("kling-video/v3.0/std");
    expect(recommendVideoModel({ kind: "action", hasVoice: true }).model).toContain("seedance-2.0");
    expect(recommendVideoModel({ kind: "action", hasVoice: false }).model).toContain("kling-video/v3.0/pro");
  });

  it("reads the scene of a script", () => {
    const product = { queMostrar: "Primer plano del plato de churros", comoGrabar: "Celular quieto", queDecir: "" };
    const talking = { queMostrar: "Persona sirviendo chocolate", comoGrabar: "Mano en cuadro", queDecir: "Probá esto" };
    expect(recommendSceneModel(product).model).toContain("std");
    expect(recommendSceneModel(talking).model).toContain("seedance");
    expect(recommendSceneModel(talking, "").model).toContain("kling-video/v3.0/pro");
  });

  it("every catalog model is cheaper per clip than the premium one, except itself", () => {
    const premium = videoClipCost("bytedance/seedance-2.5/text-to-video", 8)!;
    for (const m of VIDEO_MODELS) expect(videoClipCost(m.id, 8)!).toBeLessThanOrEqual(premium);
    expect(videoClipCost("unknown/model", 8)).toBeNull();
  });

  it("auto is a choice, not a model id", () => {
    expect(videoModelChoice(null)).toBe("auto");
    expect(videoModelChoice('{"higgsfield":"kling-video/v3.0/pro/text-to-video"}')).toBe("kling-video/v3.0/pro/text-to-video");
    expect(resolveVideoModel(higgsfieldProvider, "auto")).toBe(higgsfieldProvider.defaultModel);
  });

  it("names models for people", () => {
    expect(videoModelName("bytedance/seedance-2.0/text-to-video")).toBe("Seedance 2.0");
    expect(videoModelName("higgsfield-ai/soul/v2/standard")).toBe("Soul 2");
  });
});

describe("Higgsfield rate cards", () => {
  const seedance =
    "Standard self-serve rates in USD per video second: 480p: $0.0804; 720p: $0.1735; 1080p: $0.4293; 4K: $0.8907. Total price = selected rate × output duration in seconds.";
  const kling =
    "Standard self-serve rates in USD per second of output video at 1080p: audio off (sound=off): $0.0962; audio on (sound=on): $0.1443. Total price = selected rate × output duration in seconds.";

  it("prices by resolution or by sound, times the seconds", () => {
    expect(priceFromDescription(seedance, { duration: 8, resolution: "720p", generate_audio: true })).toBeCloseTo(1.388);
    expect(priceFromDescription(seedance, { duration: 5, resolution: "1080p" })).toBeCloseTo(2.1465);
    expect(priceFromDescription(kling, { duration: 10, sound: "on" })).toBeCloseTo(1.443);
    expect(priceFromDescription(kling, { duration: 5, sound: "off" })).toBeCloseTo(0.481);
  });

  it("returns null when it can't tell", () => {
    expect(priceFromDescription("Contact sales", { duration: 5 })).toBeNull();
    expect(priceFromDescription(seedance, { resolution: "720p" })).toBeNull();
  });
});

describe("adapting a post to each network without AI", () => {
  const source = {
    title: "Churros con chocolate",
    hook: "¿Ya probaste los churros rellenos?",
    description: "Recién hechos, crocantes por fuera y con dulce de leche por dentro. Vení a probarlos esta semana.",
    cta: "Escribinos por WhatsApp y reservá tu docena",
    hashtags: ["churros", "#ChurrosRellenos", "#churros", "postres", "merienda", "dulce", "quito", "comida", "antojo"],
  };

  it("Instagram: hook first, CTA, up to 8 hashtags without duplicates", () => {
    const ig = adaptCopy(source, "instagram");
    expect(ig.caption.startsWith(source.hook)).toBe(true);
    expect(ig.caption).toContain(source.cta);
    expect(ig.hashtags.length).toBe(8);
    expect(new Set(ig.hashtags.map((h) => h.toLowerCase())).size).toBe(ig.hashtags.length);
    expect(ig.hashtags.every((h) => h.startsWith("#"))).toBe(true);
  });

  it("TikTok is short, Facebook has few hashtags, YouTube gets a title", () => {
    expect(adaptCopy(source, "tiktok").caption.length).toBeLessThanOrEqual(150);
    expect(adaptCopy(source, "tiktok").hashtags.length).toBe(5);
    expect(adaptCopy(source, "facebook").hashtags.length).toBe(3);
    const yt = adaptCopy(source, "youtube");
    expect(yt.titulo.length).toBeGreaterThan(0);
    expect(yt.titulo.length).toBeLessThanOrEqual(70);
  });

  it("Claude's texts win when written; the rest are adapted", () => {
    const written = [{ plataforma: "tiktok", titulo: "", caption: "Hecho por Claude", hashtags: ["#a"], nota: "" }];
    const [ig, tt] = copyForPlatforms(source, written, ["instagram", "tiktok"]);
    expect(ig.source).toBe("auto");
    expect(tt.source).toBe("claude");
    expect(copyText(tt)).toBe("Hecho por Claude\n\n#a");
  });

  it("never goes over the limit and cuts at a word", () => {
    const long = "palabra ".repeat(600);
    const fit = fitCaption(long, "instagram");
    expect(fit.length).toBeLessThanOrEqual(2200);
    expect(fit.endsWith("…")).toBe(true);
    expect(fitCaption("corto", "tiktok")).toBe("corto");
  });

  it("takes hashtags out of an uploaded video's caption", () => {
    expect(splitHashtags("Hola mundo #uno #dos")).toEqual({ body: "Hola mundo", hashtags: ["#uno", "#dos"] });
  });

  it("picks the right video format per network", () => {
    const versions = [
      { id: "v", label: "Vertical 9:16" },
      { id: "f", label: "Feed 4:5" },
    ];
    expect(bestVersionFor(versions, "facebook")?.id).toBe("f");
    expect(bestVersionFor(versions, "tiktok")?.id).toBe("v");
    expect(bestVersionFor([{ id: "x", label: "Original" }], "tiktok")).toBeNull();
  });
});
