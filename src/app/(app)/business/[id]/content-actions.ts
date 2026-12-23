"use server";

import path from "path";
import { randomUUID } from "crypto";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/dal";
import { creditBalance, notEnoughCredits } from "@/lib/credits";
import { uploadBlockedReason } from "@/lib/usageServer";
import { businessClaude } from "@/lib/claude";
import { toAiBusiness } from "@/lib/businessContext";
import type { GeneratedCampaign } from "@/lib/ai";
import {
  generateContentPiece,
  postMetricsSummary,
  purposeLabel,
  recordingStatus,
  FULL_TAKE_SLOT,
  FULL_TAKE_SCENE,
  type RecordingSource,
  type GeneratedCompetitorIdeas,
  type GeneratedContentPiece,
  type PieceBrief,
} from "@/lib/contentAi";
import { storageKey, saveUpload, deleteStored, fileSize } from "@/lib/storage";
import { processSceneTake, isTakeStalled } from "@/lib/jobs/processTake";
import { generateSceneTake } from "@/lib/jobs/generateTake";
import { businessVideoAi, type VideoAi } from "@/lib/videoGen/credentials";
import { getVideoProvider, sceneVideoPrompt, videoModelChoice } from "@/lib/videoGen";
import { recommendSceneModel } from "@/lib/videoGen/recommend";
import { fallbackClipCost, isVideoAuto, typicalClaudeCost, videoModelInfo, videoModelName } from "@/lib/aiCatalog";
import type { PieceScene } from "@/lib/contentAi";
import { improveVisualPrompt } from "@/lib/videoGen/improve";
import { parseStrategy } from "@/lib/distribution";
import { generatePlatformCopy, copyPlatformsFor } from "@/lib/platformCopy";
import { assembleContentPiece, isAssemblyStalled } from "@/lib/jobs/assemblePiece";

const MAX_TAKE_BYTES = 300 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set([".mp4", ".mov", ".m4v", ".webm"]);

const piecePath = (businessId: string, pieceId: string) => `/business/${businessId}/pieces/${pieceId}`;

// The model a scene is generated with: the one picked in the form, else the
// business's choice; "auto" = the best for this scene at the best price
// (lib/aiCatalog.ts). Only catalog models or the business's own saved model.
function sceneVideoAi(
  base: VideoAi,
  business: { videoAiModels: string | null },
  picked: string,
  scene: Pick<PieceScene, "queMostrar" | "comoGrabar" | "queDecir">,
  narration: string
): VideoAi | { error: string } {
  const saved = videoModelChoice(business.videoAiModels, base.provider.id);
  const choice = picked.trim() || saved;
  if (isVideoAuto(choice)) return { ...base, model: recommendSceneModel(scene, narration).model };
  if (!videoModelInfo(choice) && choice !== saved) return { error: "Ese modelo de video no está disponible." };
  return { ...base, model: choice };
}

function withError(url: string, message: string): string {
  return `${url}${url.includes("?") ? "&" : "?"}error=${encodeURIComponent(message.slice(0, 300))}`;
}

type SourceRef = { permalink: string | null; competitor: string; why: string };

// Shared by every way of creating a piece: generate, save, open it.
async function createPiece(
  businessId: string,
  errorUrl: string,
  brief: PieceBrief,
  source: {
    sourceType: "campaign" | "competitor_idea" | "brief";
    sourceSummary: string;
    sourceRefs?: SourceRef[];
    campaignId?: string;
    contentIndex?: number;
  }
): Promise<never> {
  const business = await prisma.business.findUniqueOrThrow({
    where: { id: businessId },
    include: { products: true },
  });
  const ai = businessClaude(business);

  let pieceId: string;
  try {
    const { content, resolvedModel } = await generateContentPiece(ai, toAiBusiness(business), brief);
    const piece = await prisma.contentPiece.create({
      data: {
        businessId,
        campaignId: source.campaignId,
        contentIndex: source.contentIndex,
        sourceType: source.sourceType,
        sourceSummary: source.sourceSummary,
        sourceRefs: source.sourceRefs ? JSON.stringify(source.sourceRefs) : null,
        purpose: content.proposito,
        format: content.formato,
        hook: content.hook,
        content: JSON.stringify(content),
        provider: "anthropic",
        model: resolvedModel,
      },
    });
    pieceId = piece.id;
  } catch (err) {
    redirect(withError(errorUrl, err instanceof Error ? err.message : "Error al generar el guion."));
  }
  revalidatePath(`/business/${businessId}`, "layout");
  redirect(piecePath(businessId, pieceId));
}

// "¿Sobre qué quieres tu próximo video?" — free brief from the owner.
export async function createPieceFromBrief(businessId: string, formData: FormData) {
  await requireBusinessAccess(businessId);
  const brief = String(formData.get("brief") ?? "").trim();
  const purpose = String(formData.get("purpose") ?? "").trim();
  if (brief.length < 5) {
    redirect(withError(`/business/${businessId}/copywriter`, "Cuéntanos con un poco más de detalle de qué quieres el video."));
  }
  await createPiece(
    businessId,
    `/business/${businessId}/copywriter`,
    { brief, purpose: purpose ? purposeLabel(purpose) : undefined },
    { sourceType: "brief", sourceSummary: brief }
  );
}

export async function createPieceFromCampaign(businessId: string, campaignId: string, contentIndex: number) {
  await requireBusinessAccess(businessId);
  const campaign = await prisma.campaign.findFirst({ where: { id: campaignId, businessId } });
  if (!campaign) redirect(`/business/${businessId}`);

  const existing = await prisma.contentPiece.findFirst({ where: { campaignId, contentIndex } });
  if (existing) redirect(piecePath(businessId, existing.id));

  const errorUrl = `/business/${businessId}/campaigns/${campaignId}`;
  let content: GeneratedCampaign;
  try {
    content = JSON.parse(campaign.content) as GeneratedCampaign;
  } catch {
    redirect(withError(errorUrl, "No se pudo leer el contenido de esta campaña."));
  }
  const item = content.contenido[contentIndex];
  if (!item) redirect(withError(errorUrl, "Esa pieza de contenido ya no existe."));

  await createPiece(
    businessId,
    errorUrl,
    {
      brief: `Pieza de la campaña "${campaign.title}". Objetivo: ${content.objetivo}. Concepto: ${content.concepto}. Oferta: ${content.oferta}. Audiencia: ${content.audiencia}.`,
      hook: item.hook,
      format: item.formato,
      cta: content.cta,
    },
    {
      sourceType: "campaign",
      sourceSummary: `Campaña: ${campaign.title}`,
      campaignId,
      contentIndex,
    }
  );
}

export async function createPieceFromIdea(businessId: string, batchId: string, ideaIndex: number) {
  await requireBusinessAccess(businessId);
  const errorUrl = `/business/${businessId}/competitors`;
  const batch = await prisma.competitorIdeaBatch.findFirst({ where: { id: batchId, businessId } });
  if (!batch) redirect(errorUrl);

  const ideas = JSON.parse(batch.content) as GeneratedCompetitorIdeas;
  const idea = ideas.ideas[ideaIndex];
  if (!idea) redirect(withError(errorUrl, "Esa idea ya no existe."));

  const posts = await prisma.competitorPost.findMany({
    where: { id: { in: idea.referencias }, competitor: { businessId } },
    include: { competitor: true },
  });
  const competitorName = (p: (typeof posts)[number]) =>
    p.competitor.instagramUsername ? `@${p.competitor.instagramUsername}` : p.competitor.name;

  await createPiece(
    businessId,
    errorUrl,
    {
      brief: `${idea.titulo}. ${idea.concepto} Por qué: ${idea.porQue}`,
      hook: idea.hook,
      format: idea.formato,
      purpose: purposeLabel(idea.proposito),
      cta: idea.cta,
      references: posts.map((p) => ({
        competitor: competitorName(p),
        caption: p.caption ?? p.notes ?? "",
        metrics: postMetricsSummary({ likes: p.likeCount, comments: p.commentsCount, source: p.source }),
      })),
    },
    {
      sourceType: "competitor_idea",
      sourceSummary: `Idea basada en la competencia: ${idea.titulo}`,
      sourceRefs: posts.map((p) => ({ permalink: p.permalink, competitor: competitorName(p), why: idea.porQue })),
    }
  );
}

export async function deletePiece(businessId: string, pieceId: string) {
  await requireBusinessAccess(businessId);
  const piece = await prisma.contentPiece.findFirst({ where: { id: pieceId, businessId } });
  if (piece) {
    await prisma.contentPiece.delete({ where: { id: pieceId } });
    // Takes only; assembled videos stay (they are VideoAssets of their own).
    await deleteStored(storageKey(businessId, "pieces", pieceId, "takes")).catch(() => {});
  }
  revalidatePath(`/business/${businessId}`, "layout");
  redirect(`/business/${businessId}/copywriter`);
}

// ---------------------------------------------------------------------------
// Takes
// ---------------------------------------------------------------------------

export type UploadTakeState = { error?: string; ok?: boolean };

export async function uploadSceneTake(
  businessId: string,
  pieceId: string,
  sceneNumber: number,
  slot: string,
  _prev: UploadTakeState,
  formData: FormData
): Promise<UploadTakeState> {
  await requireBusinessAccess(businessId);
  const piece = await prisma.contentPiece.findFirst({ where: { id: pieceId, businessId } });
  if (!piece) return { error: "No encontramos este guion." };
  if (piece.assemblyStatus === "assembling") {
    return { error: "Espera a que termine de armarse el video antes de cambiar una toma." };
  }
  const content = JSON.parse(piece.content) as GeneratedContentPiece;
  if (slot === FULL_TAKE_SLOT) {
    // The whole script recorded in one video.
    if (sceneNumber !== FULL_TAKE_SCENE) return { error: "Toma inválida." };
    if (piece.variantsStatus === "rendering") {
      return { error: "Espera a que terminen de generarse los creativos antes de cambiar el video." };
    }
  } else if (!content.escenas.some((s) => s.numero === sceneNumber)) {
    return { error: "Esa escena no existe." };
  } else if (slot !== "main") {
    // Alternative openings replace scene 1 for one hook of the plan.
    const hook = parseStrategy(piece.strategy)?.hooks.find((h) => `hook:${h.codigo}` === slot);
    if (!hook || hook.original || sceneNumber !== 1) return { error: "Ese hook ya no existe en el plan." };
    if (piece.variantsStatus === "rendering") {
      return { error: "Espera a que terminen de generarse los creativos antes de cambiar una toma." };
    }
  }

  const file = formData.get("video");
  if (!(file instanceof File) || file.size === 0) return { error: "Selecciona un video." };
  if (!file.type.startsWith("video/")) return { error: "El archivo debe ser un video." };
  if (file.size > MAX_TAKE_BYTES) return { error: "La toma supera el máximo de 300 MB." };
  const blocked = await uploadBlockedReason(businessId, file.size);
  if (blocked) return { error: blocked };

  const rawExt = path.extname(file.name).toLowerCase();
  const ext = ALLOWED_EXTENSIONS.has(rawExt) ? rawExt : ".mp4";
  const takeId = randomUUID();
  const key = storageKey(businessId, "pieces", pieceId, "takes", takeId, `original${ext}`);

  try {
    await saveUpload(key, file);
  } catch (err) {
    console.error("[uploadSceneTake] save failed", err);
    return { error: "No se pudo guardar el video. Intenta de nuevo." };
  }

  const uniqueTake = { contentPieceId_sceneNumber_slot: { contentPieceId: pieceId, sceneNumber, slot } };
  const previous = await prisma.sceneTake.findUnique({ where: uniqueTake });
  await prisma.sceneTake.upsert({
    where: uniqueTake,
    create: { id: takeId, contentPieceId: pieceId, sceneNumber, slot, originalFilename: file.name, originalPath: key },
    update: {
      id: takeId,
      originalFilename: file.name,
      originalPath: key,
      status: "uploaded",
      source: "upload",
      aiPrompt: null,
      aiNarration: null,
      aiModel: null,
      durationSeconds: null,
      hasAudio: null,
      transcript: null,
      keepIntervals: null,
      review: null,
      errorMessage: null,
    },
  });
  if (previous) {
    // The replaced recording (and its extracted audio) is no longer used.
    await deleteStored(storageKey(businessId, "pieces", pieceId, "takes", previous.id)).catch(() => {});
  }

  after(() => processSceneTake(takeId));
  revalidatePath(piecePath(businessId, pieceId));
  revalidatePath(`${piecePath(businessId, pieceId)}/creatives`);
  return { ok: true };
}

// Creates (or replaces) a scene's main take as an AI take in "generating";
// the caller starts generateSceneTake. null = the scene is busy.
async function startAiTake(
  businessId: string,
  pieceId: string,
  sceneNumber: number,
  videoAi: VideoAi,
  prompt: string,
  narration: string
): Promise<string | null> {
  const slot = "main";
  const uniqueTake = { contentPieceId_sceneNumber_slot: { contentPieceId: pieceId, sceneNumber, slot } };
  const previous = await prisma.sceneTake.findUnique({ where: uniqueTake });
  if (previous && ["generating", "uploaded", "processing"].includes(previous.status) && !isTakeStalled(previous)) {
    return null;
  }

  const takeId = randomUUID();
  const key = storageKey(businessId, "pieces", pieceId, "takes", takeId, "original.mp4");
  const fresh = {
    id: takeId,
    originalFilename: `Generada con IA · ${videoModelName(videoAi.model)}`,
    originalPath: key,
    status: "generating",
    source: "ai",
    aiPrompt: prompt,
    aiNarration: narration,
    aiModel: `${videoAi.provider.id}:${videoAi.model}`,
    durationSeconds: null,
    hasAudio: null,
    transcript: null,
    keepIntervals: null,
    review: null,
    errorMessage: null,
  };
  await prisma.sceneTake.upsert({
    where: uniqueTake,
    create: { ...fresh, contentPieceId: pieceId, sceneNumber, slot },
    update: fresh,
  });
  if (previous) {
    await deleteStored(storageKey(businessId, "pieces", pieceId, "takes", previous.id)).catch(() => {});
  }

  return takeId;
}

// "Generar esta escena con IA": instead of recording, the business's video
// provider (lib/videoGen) makes the clip from the (editable) scene prompt.
// The result becomes this scene's take, like an upload.
export async function generateTakeWithAi(
  businessId: string,
  pieceId: string,
  sceneNumber: number,
  _prev: UploadTakeState,
  formData: FormData
): Promise<UploadTakeState> {
  const { business } = await requireBusinessAccess(businessId);
  const piece = await prisma.contentPiece.findFirst({ where: { id: pieceId, businessId } });
  if (!piece) return { error: "No encontramos este guion." };
  if (piece.assemblyStatus === "assembling") {
    return { error: "Espera a que termine de armarse el video antes de cambiar una toma." };
  }
  const content = JSON.parse(piece.content) as GeneratedContentPiece;
  if (!content.escenas.some((s) => s.numero === sceneNumber)) return { error: "Esa escena no existe." };
  const videoAi = businessVideoAi(business, String(formData.get("provider") ?? ""));
  if (!videoAi) return { error: "Elige un modelo de video." };

  const prompt = String(formData.get("prompt") ?? "").trim().slice(0, 4000);
  if (prompt.length < 10) return { error: "Describe la escena que quieres generar." };
  const narration = String(formData.get("narration") ?? "").trim().slice(0, 1000);
  const scene = content.escenas.find((s) => s.numero === sceneNumber)!;
  const sceneAi = sceneVideoAi(videoAi, business, String(formData.get("model") ?? ""), scene, narration);
  if ("error" in sceneAi) return { error: sceneAi.error };

  const takeId = await startAiTake(businessId, pieceId, sceneNumber, sceneAi, prompt, narration);
  if (!takeId) return { error: "Esta escena ya se está procesando. Espera a que termine." };

  after(() => generateSceneTake(takeId));
  revalidatePath(piecePath(businessId, pieceId));
  return { ok: true };
}

// "Mejorar con IA": Claude rewrites a
// scene's visual description the way video/image models read best — one
// subject, a concrete action, a motivated camera, light and lens. Returns
// the text for the owner to review; nothing is generated or saved here.
export type ImprovePromptState = { visual?: string; error?: string; by?: string };

export async function improveScenePrompt(
  businessId: string,
  pieceId: string,
  sceneNumber: number,
  _prev: ImprovePromptState,
  formData: FormData
): Promise<ImprovePromptState> {
  const { business } = await requireBusinessAccess(businessId);
  const ai = businessClaude(business);
  const piece = await prisma.contentPiece.findFirst({ where: { id: pieceId, businessId } });
  if (!piece) return { error: "No encontramos este guion." };
  const content = JSON.parse(piece.content) as GeneratedContentPiece;
  const scene = content.escenas.find((s) => s.numero === sceneNumber);
  if (!scene) return { error: "Esa escena no existe." };

  const current = String(formData.get("prompt") ?? "").trim().slice(0, 4000);
  const provider = getVideoProvider(String(formData.get("provider") ?? ""));
  try {
    const visual = await improveVisualPrompt({ ai, business, scene, current, stillOnly: provider ? !provider.realMotion : false });
    return { visual, by: "Claude" };
  } catch (err) {
    return { error: err instanceof Error ? err.message.slice(0, 300) : "No se pudo mejorar la descripción." };
  }
}

// "Generar todas las escenas con IA": every scene without a usable take is
// generated with the chosen video AI (e.g. Higgsfield). With a text AI
// configured, Claude first rewrites each scene's description for
// the video model, seeing the whole script so all clips share one look;
// if that fails the scene still goes out with the script's description.
// Takes then follow the normal pipeline and the video is assembled as usual.
export type GenerateAllState = { error?: string; started?: number; skipped?: number; improvedBy?: string | null };

export async function generateAllScenesWithAi(
  businessId: string,
  pieceId: string,
  _prev: GenerateAllState,
  formData: FormData
): Promise<GenerateAllState> {
  const { business } = await requireBusinessAccess(businessId);
  const piece = await prisma.contentPiece.findFirst({ where: { id: pieceId, businessId }, include: { takes: true } });
  if (!piece) return { error: "No encontramos este guion." };
  if (piece.assemblyStatus === "assembling") return { error: "Espera a que termine de armarse el video." };
  const videoAi = businessVideoAi(business, String(formData.get("provider") ?? ""));
  if (!videoAi) return { error: "Elige un modelo de video." };
  const replaceReady = formData.get("replace") === "on";
  const textAi = formData.get("improve") === "on" ? businessClaude(business) : null;

  const content = JSON.parse(piece.content) as GeneratedContentPiece;
  const takeByScene = new Map(piece.takes.filter((t) => t.slot === "main").map((t) => [t.sceneNumber, t]));
  const todo = content.escenas.filter((scene) => {
    const take = takeByScene.get(scene.numero);
    if (!take || take.status === "error" || isTakeStalled(take)) return true;
    return take.status === "ready" && replaceReady;
  });
  if (todo.length === 0) {
    return { error: "Todas las escenas ya tienen su toma (o se están procesando). Marca “reemplazar” para generarlas de nuevo." };
  }

  const picked = String(formData.get("model") ?? "");
  // All or nothing: a video with half its scenes is no use to anyone.
  let costUsd = textAi ? typicalClaudeCost(null, "scene_prompt") * todo.length : 0;
  for (const scene of todo) {
    const sceneAi = sceneVideoAi(videoAi, business, picked, scene, sceneVideoPrompt(scene, business).narration);
    if ("error" in sceneAi) return { error: sceneAi.error };
    costUsd += fallbackClipCost(sceneAi.model, videoAi.provider.clampDuration(scene.duracionSegundos, sceneAi.model));
  }
  const balance = await creditBalance(businessId);
  if (balance.metered && balance.leftUsd < costUsd) return { error: notEnoughCredits(costUsd, balance.leftUsd) };

  const started: { takeId: string; scene: (typeof todo)[number] }[] = [];
  for (const scene of todo) {
    const { visual, narration } = sceneVideoPrompt(scene, business);
    const sceneAi = sceneVideoAi(videoAi, business, picked, scene, narration);
    if ("error" in sceneAi) return { error: sceneAi.error };
    const takeId = await startAiTake(businessId, pieceId, scene.numero, sceneAi, visual, narration);
    if (takeId) started.push({ takeId, scene });
  }

  after(() =>
    Promise.all(
      started.map(async ({ takeId, scene }) => {
        if (textAi) {
          try {
            const visual = await improveVisualPrompt({
              ai: textAi,
              business,
              scene,
              current: sceneVideoPrompt(scene, business).visual,
              stillOnly: !videoAi.provider.realMotion,
              piece: content,
            });
            await prisma.sceneTake.updateMany({ where: { id: takeId, status: "generating" }, data: { aiPrompt: visual } });
          } catch (err) {
            console.error(`[generateAllScenesWithAi ${takeId}] prompt not improved`, err);
          }
        }
        await generateSceneTake(takeId);
      })
    )
  );
  revalidatePath(piecePath(businessId, pieceId));
  return {
    started: started.length,
    skipped: content.escenas.length - started.length,
    improvedBy: textAi ? "Claude" : null,
  };
}

export async function retryTake(businessId: string, pieceId: string, takeId: string) {
  await requireBusinessAccess(businessId);
  const take = await prisma.sceneTake.findFirst({
    where: { id: takeId, contentPieceId: pieceId, contentPiece: { businessId } },
  });
  if (take && (take.status === "error" || isTakeStalled(take))) {
    // An AI take whose clip never arrived is generated again; anything with
    // a file on disk is just processed again.
    const regenerate = take.source === "ai" && (await fileSize(take.originalPath)) == null;
    await prisma.sceneTake.update({
      where: { id: takeId },
      data: { status: regenerate ? "generating" : "uploaded", errorMessage: null },
    });
    after(() => (regenerate ? generateSceneTake(takeId) : processSceneTake(takeId)));
  }
  revalidatePath(piecePath(businessId, pieceId));
  revalidatePath(`${piecePath(businessId, pieceId)}/creatives`);
}

// ---------------------------------------------------------------------------
// Assembly
// ---------------------------------------------------------------------------

export async function assemblePiece(businessId: string, pieceId: string, source: RecordingSource) {
  await requireBusinessAccess(businessId);
  const piece = await prisma.contentPiece.findFirst({
    where: { id: pieceId, businessId },
    include: { takes: true },
  });
  if (!piece) redirect(`/business/${businessId}`);

  const content = JSON.parse(piece.content) as GeneratedContentPiece;
  const status = recordingStatus(content, piece.takes);
  if (source === "scenes" && !status.scenesReady) {
    redirect(withError(piecePath(businessId, pieceId), "Sube y espera a que estén listas todas las escenas."));
  }
  if (source === "full" && !status.fullReady) {
    redirect(withError(piecePath(businessId, pieceId), "Sube el video completo y espera a que esté listo."));
  }

  // Atomic claim: a double click can't start two renders.
  const claimed = await prisma.contentPiece.updateMany({
    where: {
      id: pieceId,
      OR: [{ assemblyStatus: { not: "assembling" } }, ...(isAssemblyStalled(piece) ? [{ id: pieceId }] : [])],
    },
    data: { assemblyStatus: "assembling", assemblyError: null },
  });
  if (claimed.count > 0) after(() => assembleContentPiece(pieceId, source));
  redirect(piecePath(businessId, pieceId));
}

// ---------------------------------------------------------------------------
// Captions per platform
// ---------------------------------------------------------------------------

export async function generatePieceCopy(businessId: string, pieceId: string) {
  await requireBusinessAccess(businessId);
  const piece = await prisma.contentPiece.findFirst({ where: { id: pieceId, businessId } });
  if (!piece) redirect(`/business/${businessId}/copywriter`);
  const business = await prisma.business.findUniqueOrThrow({ where: { id: businessId }, include: { products: true } });
  const ai = businessClaude(business);
  try {
    const copy = await generatePlatformCopy(
      ai,
      toAiBusiness(business),
      JSON.parse(piece.content) as GeneratedContentPiece,
      copyPlatformsFor(business.mainPlatforms)
    );
    await prisma.contentPiece.update({ where: { id: pieceId }, data: { platformCopy: JSON.stringify(copy) } });
  } catch (err) {
    redirect(withError(piecePath(businessId, pieceId), err instanceof Error ? err.message : "No se pudieron generar los textos."));
  }
  revalidatePath(piecePath(businessId, pieceId));
  redirect(`${piecePath(businessId, pieceId)}#textos`);
}
