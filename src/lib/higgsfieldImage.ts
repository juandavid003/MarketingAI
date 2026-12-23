import "server-only";
import { higgsfieldEstimate, higgsfieldRun } from "@/lib/videoGen/providers/higgsfield";
import { download } from "@/lib/videoGen/http";
import { VideoGenError, clientVideoError } from "@/lib/videoGen/types";
import { aiAccess, holdUsage, refundUsage, settleUsage } from "@/lib/credits";
import { IMAGE_MODEL_INFO } from "@/lib/aiCatalog";
import type { UsageFeature } from "@/lib/aiUsage";

// Ad images on Higgsfield (Soul 2 by default), the same key as the video
// scenes. Priced with Higgsfield's estimate endpoint before running and paid
// as lib/credits.ts says.
// Docs: https://docs.higgsfield.ai/docs/models/soul-2/generate.md

export const HIGGSFIELD_IMAGE_MODEL = process.env.HIGGSFIELD_IMAGE_MODEL?.trim() || "higgsfield-ai/soul/v2/standard";

export type ImageAspect = "9:16" | "1:1" | "4:3" | "3:4" | "16:9";

export async function generateHiggsfieldImage(input: {
  businessId: string;
  prompt: string;
  aspectRatio?: ImageAspect;
  feature?: UsageFeature;
}): Promise<{ data: Buffer; extension: "png" | "jpg" | "webp"; model: string; costUsd: number }> {
  const model = HIGGSFIELD_IMAGE_MODEL;
  const body = { prompt: input.prompt.slice(0, 4000), aspect_ratio: input.aspectRatio ?? "4:3", resolution: "1080p" };

  const access = await aiAccess(input.businessId, "higgsfield");
  const costUsd = (await higgsfieldEstimate(access.apiKey, model, body)) ?? IMAGE_MODEL_INFO.usdPerImage;
  const hold = await holdUsage(access, { feature: input.feature ?? "image", model, units: 1, costUsd });
  let data: Buffer;
  try {
    const status = await higgsfieldRun(access.apiKey, model, body, AbortSignal.timeout(5 * 60 * 1000));
    const url = status.images?.[0]?.url;
    if (!url) throw new VideoGenError("Higgsfield terminó pero no devolvió una imagen.");
    data = await download(url, {});
  } catch (err) {
    await refundUsage(hold);
    throw access.mode === "own" ? err : clientVideoError(err);
  }
  await settleUsage(hold);
  return { data, extension: imageExtension(data), model, costUsd };
}

function imageExtension(data: Buffer): "png" | "jpg" | "webp" {
  if (data[0] === 0x89 && data[1] === 0x50) return "png";
  if (data[0] === 0x52 && data[1] === 0x49 && data[8] === 0x57) return "webp";
  return "jpg";
}
