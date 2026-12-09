import { afterEach, describe, expect, it, vi } from "vitest";
import {
  VIDEO_PROVIDERS,
  getVideoProvider,
  parseVideoModels,
  promptWithNarration,
  resolveVideoModel,
  sceneVideoPrompt,
  VideoGenError,
} from "@/lib/videoGen";
import { availableVideoProviderIds, businessVideoAi, type VideoKeyFields } from "@/lib/videoGen/credentials";
import { classifyScene, recommendProvider, stackStatus } from "@/lib/videoGen/recommend";
import { encryptSecret } from "@/lib/crypto";
import type { PieceScene } from "@/lib/contentAi";

// The AI video layer must keep working when a provider or model changes:
// these pin the contract (registry, keys, recommendation, prompt, and each
// provider's HTTP flow) without calling any real API.

const scene: PieceScene = {
  numero: 2,
  duracionSegundos: 6,
  queMostrar: "Manos amasando pan en una mesa de madera",
  queDecir: "Todo lo hacemos a mano, cada mañana.",
  textoPantalla: "Hecho a mano",
  comoGrabar: "Plano cenital, luz natural de ventana",
};
const productScene: PieceScene = {
  ...scene,
  queMostrar: "El pastel de chocolate en la vitrina, primer plano",
  comoGrabar: "Celular fijo, luz suave",
};
const business = { name: "Panadería Sol", industry: "Panadería", location: "Quito", brandTone: "cálido", brandColors: "#F59E0B" };
const ids = VIDEO_PROVIDERS.map((p) => p.id);

const noKeys: VideoKeyFields = {
  higgsfieldApiKeyEncrypted: null,
  videoAiModels: null,
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("registry and models", () => {
  it("lists unique providers with a default model each", () => {
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of VIDEO_PROVIDERS) expect(p.defaultModel).toBeTruthy();
    expect(getVideoProvider("nope")).toBeNull();
  });

  it("business model > env default > built-in default", () => {
    const hf = getVideoProvider("higgsfield")!;
    expect(resolveVideoModel(hf, null)).toBe(hf.defaultModel);
    vi.stubEnv("VIDEO_AI_DEFAULT_MODEL_HIGGSFIELD", "kling-video/v3.0/pro/text-to-video");
    expect(resolveVideoModel(hf, "  ")).toBe("kling-video/v3.0/pro/text-to-video");
    expect(resolveVideoModel(hf, "alibaba/mine")).toBe("alibaba/mine");
  });

  it("parses the per-provider model map defensively", () => {
    expect(parseVideoModels('{"higgsfield":"a/x","gemini":"  ","openai":3}')).toEqual({ higgsfield: "a/x" });
    expect(parseVideoModels("not json")).toEqual({});
    expect(parseVideoModels("[1]")).toEqual({});
  });

});

describe("keys per provider", () => {
  it("nothing without a Higgsfield key; Claude alone doesn't make video", () => {
    expect(availableVideoProviderIds(noKeys)).toEqual([]);
    expect(businessVideoAi(noKeys, "higgsfield")).toBeNull();
  });

  it("Higgsfield runs on its own key with the business model override; removed providers resolve to nothing", () => {
    const b = { ...noKeys, higgsfieldApiKeyEncrypted: encryptSecret("kid:ksecret"), videoAiModels: '{"higgsfield":"kling-video/v3.0/pro/text-to-video"}' };
    expect(availableVideoProviderIds(b)).toEqual(["higgsfield"]);
    const ai = businessVideoAi(b, "higgsfield");
    expect(ai?.apiKey).toBe("kid:ksecret");
    expect(ai?.model).toBe("kling-video/v3.0/pro/text-to-video");
    for (const gone of ["fal", "gemini", "openai"]) expect(businessVideoAi(b, gone)).toBeNull();
  });
});

describe("recommendation", () => {
  it("classifies scenes by what the camera sees", () => {
    expect(classifyScene(scene)).toBe("action");
    expect(classifyScene(productScene)).toBe("still");
  });

  it("recommends Higgsfield with a reason, only when its key is there", () => {
    const rec = recommendProvider({ scene, platforms: ["tiktok"], available: ["higgsfield"], providerIds: ids });
    expect(rec.best).toBe("higgsfield");
    expect(rec.upgradeHint).toBeNull();
    for (const r of rec.ranking) expect(r.reasons.length).toBeGreaterThan(0);
    expect(recommendProvider({ scene: productScene, platforms: [], available: [], providerIds: ids }).best).toBeNull();
  });

  it("marks which recommended jobs the business can already do", () => {
    const s = stackStatus({ anthropic: true, openai: true, gemini: false, higgsfield: false });
    expect(s.find((r) => r.job.startsWith("Guiones"))?.ready).toBe(true);
    expect(s.find((r) => r.job.startsWith("Revisión visual"))?.ready).toBe(false);
    expect(s.find((r) => r.job.includes("video"))?.ready).toBe(false);
    expect(stackStatus({ anthropic: true, openai: false, gemini: false, higgsfield: true }).find((r) => r.job.includes("video"))?.ready).toBe(true);
  });
});

describe("scene prompt", () => {
  it("visual has the shot and no on-screen text; narration is separate", () => {
    const { visual, narration } = sceneVideoPrompt(scene, business);
    expect(visual).toContain("Vertical 9:16");
    expect(visual).toContain(scene.queMostrar);
    expect(visual).toContain("No on-screen text");
    expect(visual).not.toContain(scene.textoPantalla);
    expect(narration).toBe(scene.queDecir);
  });

  it("models with native sound get the narration inside the prompt", () => {
    expect(promptWithNarration({ visual: "v", narration: "Hola", language: "español" })).toContain('in español: "Hola"');
    expect(promptWithNarration({ visual: "v", narration: " ", language: "español" })).toContain("no speech");
  });
});

const mp4 = Buffer.from("fake-mp4-bytes");
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const req = { visual: "v", narration: "Hola", language: "español", aspectRatio: "9:16" as const, durationSeconds: 6 };

describe("higgsfield provider", () => {
  const hf = getVideoProvider("higgsfield")!;

  it("submits top-level JSON with the Key id:secret header, polls and downloads video.url", async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        json({ status: "queued", request_id: "r1", status_url: "https://api.higgsfield.ai/requests/r1/status" })
      )
      .mockResolvedValueOnce(json({ status: "in_progress", request_id: "r1" }))
      .mockResolvedValueOnce(new Response("busy", { status: 503 }))
      .mockResolvedValueOnce(json({ status: "completed", request_id: "r1", video: { url: "https://cdn/out.mp4" } }))
      .mockResolvedValueOnce(new Response(mp4));
    vi.stubGlobal("fetch", fetchMock);
    const done = hf.generate({ ...req, durationSeconds: 6 }, { apiKey: "kid:ksecret", model: "/bytedance/seedance-2.0/text-to-video" });
    await vi.runAllTimersAsync();
    const out = await done;
    expect(out.data.equals(mp4)).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.higgsfield.ai/bytedance/seedance-2.0/text-to-video");
    expect((init.headers as Record<string, string>).Authorization).toBe("Key kid:ksecret");
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({ aspect_ratio: "9:16", duration: 6, resolution: "720p", generate_audio: true });
    expect(body.prompt).toContain("off-camera narrator");
    expect(body.input).toBeUndefined();
    expect(fetchMock.mock.calls[1][0]).toBe("https://api.higgsfield.ai/requests/r1/status");
    // The CDN download never carries our key.
    expect((fetchMock.mock.calls[4][1] as RequestInit).headers).toEqual({});
  });

  it("sends only the fields each model family documents", async () => {
    const { higgsfieldBody } = await import("@/lib/videoGen/providers/higgsfield");
    const r = { ...req, durationSeconds: 5 };
    expect(higgsfieldBody(r, "kling-video/v3.0/pro/text-to-video")).toMatchObject({ sound: "on" });
    expect(higgsfieldBody(r, "kling-video/v3.0/pro/text-to-video")).not.toHaveProperty("generate_audio");
    expect(Object.keys(higgsfieldBody(r, "some/new-model"))).toEqual(["prompt", "duration", "aspect_ratio"]);
  });

  it("clamps durations per family", () => {
    expect(hf.clampDuration(2, "bytedance/seedance-2.0/text-to-video")).toBe(4);
    expect(hf.clampDuration(20, "bytedance/seedance-2.0/text-to-video")).toBe(15);
    expect(hf.clampDuration(8, "kling-video/v2.5-turbo/pro/text-to-video")).toBe(10);
    expect(hf.clampDuration(3, "kling-video/v3.0/std/text-to-video")).toBe(3);
  });

  it("turns nsfw, failure and no balance into owner-readable errors", async () => {
    vi.useFakeTimers();
    const submit = () => json({ status: "queued", request_id: "r1", status_url: "https://api.higgsfield.ai/requests/r1/status" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(submit()).mockResolvedValueOnce(json({ status: "nsfw", request_id: "r1" })));
    let p = hf.generate(req, { apiKey: "a:b", model: "bytedance/seedance-2.0/text-to-video" });
    const nsfw = expect(p).rejects.toThrow(/contenido sensible/);
    await vi.runAllTimersAsync();
    await nsfw;
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(submit()).mockResolvedValueOnce(json({ status: "failed", error: "Generation failed" })));
    p = hf.generate(req, { apiKey: "a:b", model: "bytedance/seedance-2.0/text-to-video" });
    const failed = expect(p).rejects.toThrow(/Generation failed/);
    await vi.runAllTimersAsync();
    await failed;
    vi.stubGlobal("fetch", vi.fn(async () => json({ detail: "Insufficient balance" }, 403)));
    await expect(hf.generate(req, { apiKey: "a:b", model: "bytedance/seedance-2.0/text-to-video" })).rejects.toThrow(/saldo/);
    await expect(hf.generate(req, { apiKey: "a:b", model: "../../etc" })).rejects.toBeInstanceOf(VideoGenError);
  });

  it("joins the key id and secret, also pasted together", async () => {
    const { joinHiggsfieldKey } = await import("@/lib/videoGen/providers/higgsfield");
    expect(joinHiggsfieldKey(" abcd1234 ", " s3cr3tvalue ")).toBe("abcd1234:s3cr3tvalue");
    expect(joinHiggsfieldKey("abcd1234:s3cr3tvalue", "")).toBe("abcd1234:s3cr3tvalue");
    expect(joinHiggsfieldKey("abcd1234", "")).toBeNull();
  });

  it("is recommended for action scenes when the business has its key", () => {
    const rec = recommendProvider({ scene, platforms: ["tiktok"], available: ["higgsfield", "openai"], providerIds: ids });
    expect(rec.best).toBe("higgsfield");
    expect(businessVideoAi({ ...noKeys, higgsfieldApiKeyEncrypted: null }, "higgsfield")).toBeNull();
  });
});
