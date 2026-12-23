import { getVideoProvider, parseVideoModels, resolveVideoModel } from "./index";
import type { VideoGenProvider } from "./types";

export type VideoAi = { provider: VideoGenProvider; model: string };

// The provider and the business's model for it. Which key it runs on is
// decided when it generates (lib/credits.ts).
export function businessVideoAi(b: { videoAiModels: string | null }, providerId: string): VideoAi | null {
  const provider = getVideoProvider(providerId);
  if (!provider) return null;
  return { provider, model: resolveVideoModel(provider, parseVideoModels(b.videoAiModels)[provider.id]) };
}
