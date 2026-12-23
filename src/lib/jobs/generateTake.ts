import "server-only";
import { prisma } from "@/lib/prisma";
import { shortErrorMessage } from "@/lib/errors";
import { saveBuffer, deleteStored } from "@/lib/storage";
import { uploadBlockedReason } from "@/lib/usageServer";
import { CreditsError, aiAccess, holdUsage, refundUsage, settleUsage } from "@/lib/credits";
import { fallbackClipCost } from "@/lib/aiCatalog";
import { businessVideoAi } from "@/lib/videoGen/credentials";
import { VideoGenError, clientVideoError } from "@/lib/videoGen/types";
import { wholeScriptScene, FULL_TAKE_SLOT, type GeneratedContentPiece } from "@/lib/contentAi";
import { processSceneTake } from "@/lib/jobs/processTake";
import { languageLabel } from "@/lib/businessContext";

// Background job (after()) for a scene the owner asked the AI to generate
// instead of recording: prompt → provider → mp4 saved as the take's
// original → the same processing as an uploaded take (silences,
// transcript, review), so assembly, creatives and publishing don't need to
// know where the clip came from.

const GENERATION_TIMEOUT_MS = 15 * 60 * 1000;

export async function generateSceneTake(takeId: string): Promise<void> {
  try {
    const take = await prisma.sceneTake.findUniqueOrThrow({
      where: { id: takeId },
      include: { contentPiece: { include: { business: true } } },
    });
    if (take.status !== "generating" || take.source !== "ai" || !take.aiPrompt) return;
    const piece = take.contentPiece;
    const business = piece.business;

    // aiModel was set at request time to "<provider>:<model>" — the provider
    // the owner picked for this scene.
    const providerId = take.aiModel?.split(":")[0] ?? "";
    const base = businessVideoAi(business, providerId);
    if (!base) throw new VideoGenError("Ese proveedor de video ya no está disponible. Genera la escena de nuevo.");
    // …and the model chosen for this scene (automatic or by hand) at that moment.
    const chosen = take.aiModel?.split(":").slice(1).join(":").trim();
    const ai = chosen && chosen !== "auto" ? { ...base, model: chosen } : base;

    const content = JSON.parse(piece.content) as GeneratedContentPiece;
    const scene =
      take.slot === FULL_TAKE_SLOT ? wholeScriptScene(content) : content.escenas.find((s) => s.numero === take.sceneNumber);
    if (!scene) throw new VideoGenError("Esta escena ya no existe en el guion.");

    const request = {
      visual: take.aiPrompt,
      narration: take.aiNarration ?? "",
      language: languageLabel(business.contentLanguage),
      aspectRatio: "9:16" as const,
      durationSeconds: ai.provider.clampDuration(scene.duracionSegundos, ai.model),
    };
    // No room for the clip: say so before paying for it.
    const full = await uploadBlockedReason(business.id, 0);
    if (full) throw new VideoGenError(full);

    // Price it first (Higgsfield's own estimate) and take the credits; they
    // go back if the clip doesn't come out.
    const access = await aiAccess(business.id, "higgsfield");
    const costUsd =
      (await ai.provider.estimateUsd(request, { apiKey: access.apiKey, model: ai.model })) ??
      fallbackClipCost(ai.model, request.durationSeconds);
    const hold = await holdUsage(access, {
      feature: "video",
      model: ai.model,
      units: request.durationSeconds,
      costUsd,
    });
    let result;
    try {
      result = await ai.provider.generate(request, {
        apiKey: access.apiKey,
        model: ai.model,
        signal: AbortSignal.timeout(GENERATION_TIMEOUT_MS),
      });
    } catch (err) {
      await refundUsage(hold);
      throw access.mode === "own" ? err : clientVideoError(err);
    }
    await settleUsage(hold);

    const blocked = await uploadBlockedReason(business.id, result.data.length);
    if (blocked) throw new VideoGenError(blocked);
    await saveBuffer(take.originalPath, result.data);

    // Hand over to the normal take pipeline (it claims "uploaded").
    const handed = await prisma.sceneTake.updateMany({
      where: { id: takeId, status: "generating" },
      data: { status: "uploaded", errorMessage: null, aiModel: `${ai.provider.id}:${ai.model}` },
    });
    if (handed.count > 0) {
      await processSceneTake(takeId);
    } else {
      // Replaced by an upload while generating: this clip is an orphan.
      await deleteStored(take.originalPath).catch(() => {});
    }
  } catch (err) {
    const message =
      err instanceof VideoGenError || err instanceof CreditsError ? err.message : shortErrorMessage(err, "No se pudo generar la escena con IA.");
    console.error(`[generateSceneTake ${takeId}]`, err);
    await prisma.sceneTake
      .updateMany({ where: { id: takeId, status: "generating" }, data: { status: "error", errorMessage: message } })
      .catch(() => {});
  }
}
