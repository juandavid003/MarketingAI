import "server-only";
import { decryptSecret } from "@/lib/crypto";
import { VIDEO_PROVIDERS, getVideoProvider, parseVideoModels, resolveVideoModel } from "./index";
import type { KeySource, VideoGenProvider } from "./types";

export type VideoAi = { provider: VideoGenProvider; apiKey: string; model: string };

export type VideoKeyFields = {
  higgsfieldApiKeyEncrypted: string | null;
  videoAiModels: string | null;
};

// Each provider runs on a client-owned key saved in Settings.
export function encryptedKeyFor(source: KeySource, b: VideoKeyFields): string | null {
  switch (source) {
    case "higgsfield":
      return b.higgsfieldApiKeyEncrypted;
  }
}

// Provider ids the business can use right now (no decryption: safe for pages).
export function availableVideoProviderIds(b: VideoKeyFields): string[] {
  return VIDEO_PROVIDERS.filter((p) => encryptedKeyFor(p.keySource, b) != null).map((p) => p.id);
}

export function businessVideoAi(b: VideoKeyFields, providerId: string): VideoAi | null {
  const provider = getVideoProvider(providerId);
  if (!provider) return null;
  const encrypted = encryptedKeyFor(provider.keySource, b);
  if (!encrypted) return null;
  return {
    provider,
    apiKey: decryptSecret(encrypted),
    model: resolveVideoModel(provider, parseVideoModels(b.videoAiModels)[provider.id]),
  };
}
