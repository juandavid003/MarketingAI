"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/dal";
import { audit } from "@/lib/audit";
import { encryptSecret } from "@/lib/crypto";
import { parseVideoModels } from "@/lib/videoGen";
import { checkHiggsfieldKey, joinHiggsfieldKey } from "@/lib/videoGen/providers/higgsfield";
import { VIDEO_AUTO, videoModelInfo } from "@/lib/aiCatalog";
import type { AiSettingsState } from "../actions";

// Higgsfield in Settings, owner only like every key: the key (one field)
// and, apart, which video model makes the scenes.

// The key as Higgsfield shows it: an ID and a secret. Pasted as "ID:secret",
// as both separated by a space or a line, or in the two optional fields.
export async function saveHiggsfieldKey(
  businessId: string,
  _prev: AiSettingsState,
  formData: FormData
): Promise<AiSettingsState> {
  const { user } = await requireBusinessAccess(businessId, "manage_settings");
  if (user.role !== "admin") return { error: "La IA ya viene incluida en tu plan: no necesitas claves." };
  const pasted = String(formData.get("key") ?? "").trim();
  const [first, second = ""] = pasted.includes(":") ? [pasted, ""] : pasted.split(/\s+/, 2);
  const key = joinHiggsfieldKey(first ?? "", second);
  if (!key) return { error: "Pega la key de Higgsfield como ID:secreto (o el ID y el secreto separados por un espacio)." };

  const check = await checkHiggsfieldKey(key);
  if (check.status === "invalid") return { error: check.message };

  await prisma.business.update({ where: { id: businessId }, data: { higgsfieldApiKeyEncrypted: encryptSecret(key) } });
  await audit({ action: "video_ai.updated", actor: user, businessId, details: { provider: "higgsfield", keyUpdated: true } });
  revalidatePath(`/business/${businessId}`, "layout");
  return { success: true, warning: check.message };
}

// "auto" (the right model for each scene, lib/aiCatalog.ts) or one model
// from the catalog for every scene.
export async function saveVideoModel(businessId: string, formData: FormData) {
  const { user } = await requireBusinessAccess(businessId, "manage_settings");
  const raw = String(formData.get("model") ?? "").trim();
  const choice = !raw || raw === VIDEO_AUTO ? VIDEO_AUTO : videoModelInfo(raw) ? raw : null;
  if (!choice) return;
  const business = await prisma.business.findUnique({ where: { id: businessId }, select: { videoAiModels: true } });
  const models = { ...parseVideoModels(business?.videoAiModels), higgsfield: choice };
  await prisma.business.update({
    where: { id: businessId },
    data: { videoAiModels: JSON.stringify(models), videoAiProvider: null },
  });
  await audit({ action: "video_ai.updated", actor: user, businessId, details: { model: choice } });
  revalidatePath(`/business/${businessId}`, "layout");
}

export async function clearHiggsfieldKey(businessId: string) {
  const { user } = await requireBusinessAccess(businessId, "manage_settings");
  await audit({ action: "video_ai.cleared", actor: user, businessId, details: { provider: "higgsfield" } });
  await prisma.business.update({ where: { id: businessId }, data: { higgsfieldApiKeyEncrypted: null } });
  revalidatePath(`/business/${businessId}`, "layout");
}
