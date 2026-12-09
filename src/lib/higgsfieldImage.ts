import "server-only";
import { higgsfieldEstimate, higgsfieldRun } from "@/lib/videoGen/providers/higgsfield";
import { download } from "@/lib/videoGen/http";
import { VideoGenError } from "@/lib/videoGen/types";
import { higgsfieldCapBlockedReason, recordUsage } from "@/lib/aiUsageServer";
import type { UsageFeature } from "@/lib/aiUsage";

// Ad images on Higgsfield (Soul 2 by default), the same client key as the
// video scenes. Priced with Higgsfield's estimate endpoint before running,
// checked against the client's monthly cap, and recorded as usage.
// Docs: https://docs.higgsfield.ai/docs/models/soul-2/generate.md

export const HIGGSFIELD_IMAGE_MODEL = process.env.HIGGSFIELD_IMAGE_MODEL?.trim() || "higgsfield-ai/soul/v2/standard";

export type ImageAspect = "9:16" | "1:1" | "4:3" | "3:4" | "16:9";

export async function generateHiggsfieldImage(input: {
  businessId: string;
  apiKey: string;
  prompt: string;
  aspectRatio?: ImageAspect;
  feature?: UsageFeature;
}): Promise<{ data: Buffer; extension: "png" | "jpg" | "webp"; model: string; costUsd: number | null }> {
  const model = HIGGSFIELD_IMAGE_MODEL;
  const body = { prompt: input.prompt.slice(0, 4000), aspect_ratio: input.aspectRatio ?? "4:3", resolution: "1080p" };

  const estimate = await higgsfieldEstimate(input.apiKey, model, body);
  const blocked = await higgsfieldCapBlockedReason(input.businessId, estimate ?? 0);
  if (blocked) throw new VideoGenError(blocked);

  const status = await higgsfieldRun(input.apiKey, model, body, AbortSignal.timeout(5 * 60 * 1000));
  const url = status.images?.[0]?.url;
  if (!url) throw new VideoGenError("Higgsfield terminó pero no devolvió una imagen.");
  const data = await download(url, {});

  await recordUsage({
    businessId: input.businessId,
    provider: "higgsfield",
    feature: input.feature ?? "image",
    model,
    units: 1,
    costUsd: estimate ?? 0,
  });
  return { data, extension: imageExtension(data), model, costUsd: estimate };
}

function imageExtension(data: Buffer): "png" | "jpg" | "webp" {
  if (data[0] === 0x89 && data[1] === 0x50) return "png";
  if (data[0] === 0x52 && data[1] === 0x49 && data[8] === 0x57) return "webp";
  return "jpg";
}
