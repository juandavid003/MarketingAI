"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/dal";
import { audit } from "@/lib/audit";
import { encryptSecret } from "@/lib/crypto";
import { VIDEO_PROVIDERS, getVideoProvider } from "@/lib/videoGen";
import { checkHiggsfieldKey, joinHiggsfieldKey } from "@/lib/videoGen/providers/higgsfield";
import type { AiSettingsState } from "../actions";

// AI video settings (lib/videoGen), owner only like every key:
// - preferred provider ("" = follow the per-scene recommendation),
// - a model per provider (empty = recommended default),
// - the Higgsfield key, the only video key not saved elsewhere
//   (Gemini and OpenAI reuse the keys above in Settings).
export async function saveVideoAiSettings(
  businessId: string,
  _prev: AiSettingsState,
  formData: FormData
): Promise<AiSettingsState> {
  const { user } = await requireBusinessAccess(businessId, "manage_settings");

  const preferredRaw = String(formData.get("preferred") ?? "");
  const preferred = getVideoProvider(preferredRaw)?.id ?? null;
  if (preferredRaw && !preferred) return { error: "Proveedor desconocido." };

  const models: Record<string, string> = {};
  for (const p of VIDEO_PROVIDERS) {
    const m = String(formData.get(`model_${p.id}`) ?? "").trim().slice(0, 200);
    if (m) models[p.id] = m;
  }

  let warning: string | undefined;

  const hfId = String(formData.get("higgsfieldKeyId") ?? "");
  const hfSecret = String(formData.get("higgsfieldKeySecret") ?? "");
  let higgsfieldKey: string | null = null;
  if (hfId.trim() || hfSecret.trim()) {
    higgsfieldKey = joinHiggsfieldKey(hfId, hfSecret);
    if (!higgsfieldKey) return { error: "Para Higgsfield pega el ID de la key y su secreto (o los dos juntos como ID:secreto)." };
    const check = await checkHiggsfieldKey(higgsfieldKey);
    if (check.status === "invalid") return { error: check.message };
    warning = check.message;
  }

  await prisma.business.update({
    where: { id: businessId },
    data: {
      videoAiProvider: preferred,
      videoAiModels: Object.keys(models).length > 0 ? JSON.stringify(models) : null,
      ...(higgsfieldKey ? { higgsfieldApiKeyEncrypted: encryptSecret(higgsfieldKey) } : {}),
    },
  });
  await audit({ action: "video_ai.updated", actor: user, businessId, details: { preferred, models, higgsfieldUpdated: Boolean(higgsfieldKey) } });
  revalidatePath(`/business/${businessId}/settings`);
  return { success: true, warning };
}

export async function clearHiggsfieldKey(businessId: string) {
  const { user } = await requireBusinessAccess(businessId, "manage_settings");
  await audit({ action: "video_ai.cleared", actor: user, businessId, details: { provider: "higgsfield" } });
  await prisma.business.update({ where: { id: businessId }, data: { higgsfieldApiKeyEncrypted: null } });
  revalidatePath(`/business/${businessId}/settings`);
}
