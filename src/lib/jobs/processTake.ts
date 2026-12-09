import "server-only";
import { prisma } from "@/lib/prisma";
import { shortErrorMessage } from "@/lib/errors";
import { businessClaude } from "@/lib/claude";
import {
  wholeScriptScene,
  FULL_TAKE_SLOT,
  type GeneratedContentPiece,
  type PieceScene,
} from "@/lib/contentAi";
import { languageLabel } from "@/lib/businessContext";
import { reviewTakeVisually } from "@/lib/visualReview";
import { parseStrategy, estimateSpeechSeconds } from "@/lib/distribution";
import { ruleBasedReview, mergeVisual, type TakeReview } from "@/lib/takeReview";
import { scriptTranscript, type Transcript } from "@/lib/transcript";
import { probeMedia, detectSilences, keepIntervalsFromSilences, totalLength, type Interval } from "@/lib/videoEdit";
import { localPath } from "@/lib/storage";

// Background job for one uploaded scene take (scheduled with after()):
//   probe → find silences → subtitles from the script → review (rules, and
//   Claude looking at frames when the business has a Claude key).
// The take ends "ready" with a verdict; it never blocks the owner from
// assembling — a "rerecord" verdict is advice, shown with its reasons.

export const TAKE_STALL_AFTER_MS = 20 * 60 * 1000;

export function isTakeStalled(take: { status: string; updatedAt: Date }): boolean {
  return (
    ["generating", "uploaded", "processing"].includes(take.status) &&
    Date.now() - take.updatedAt.getTime() > TAKE_STALL_AFTER_MS
  );
}

export async function processSceneTake(takeId: string): Promise<void> {
  const claimed = await prisma.sceneTake.updateMany({
    where: { id: takeId, status: "uploaded" },
    data: { status: "processing", errorMessage: null },
  });
  if (claimed.count === 0) return;

  try {
    const take = await prisma.sceneTake.findUniqueOrThrow({
      where: { id: takeId },
      include: { contentPiece: { include: { business: { include: { products: true } } } } },
    });
    const piece = take.contentPiece;
    const business = piece.business;
    const content = JSON.parse(piece.content) as GeneratedContentPiece;
    let scene: PieceScene | undefined =
      take.slot === FULL_TAKE_SLOT
        ? wholeScriptScene(content)
        : content.escenas.find((s) => s.numero === take.sceneNumber);
    if (!scene) throw new Error("Esta escena ya no existe en el guion.");
    if (take.slot.startsWith("hook:")) {
      // An alternative opening: judged against the hook line it replaces.
      const hook = parseStrategy(piece.strategy)?.hooks.find((h) => `hook:${h.codigo}` === take.slot);
      if (!hook) throw new Error("Ese hook ya no existe en el plan de distribución.");
      scene = {
        ...scene,
        queDecir: hook.queDecir || scene.queDecir,
        textoPantalla: hook.texto,
        duracionSegundos: hook.queDecir ? estimateSpeechSeconds(hook.queDecir) : scene.duracionSegundos,
      };
    }

    const originalDisk = localPath(take.originalPath);
    const { durationSeconds, hasAudio } = await probeMedia(originalDisk);

    let keep: Interval[] = [[0, durationSeconds]];
    let speechSeconds = 0;
    if (hasAudio) {
      const silences = await detectSilences(originalDisk, durationSeconds);
      speechSeconds = Math.max(0, durationSeconds - totalLength(silences));
      keep = keepIntervalsFromSilences(silences, durationSeconds);
    }
    const keptSeconds = totalLength(keep);

    // Subtitles come from the words we already know: the script line (or
    // the narration of an AI scene), laid over where the voice is.
    const spoken = (take.source === "ai" ? take.aiNarration : null) || scene.queDecir;
    let transcript: Transcript | null = null;
    if (hasAudio && speechSeconds >= 0.5 && spoken.trim()) {
      transcript = scriptTranscript(spoken, keep);
    }

    let review: TakeReview = ruleBasedReview({ scene, hasAudio, takeSeconds: durationSeconds, keptSeconds, speechSeconds });

    // Visual check: Claude looks at frames of the take. AI-generated scenes
    // skip it (Higgsfield already rendered what the prompt asked for).
    const ai = businessClaude(business);
    if (ai && take.source !== "ai") {
      try {
        const visual = await reviewTakeVisually({
          ai,
          inputPath: originalDisk,
          durationSeconds,
          scene,
          language: languageLabel(business.contentLanguage),
        });
        review = { ...mergeVisual(review, visual), checkedBy: "rules+visual_ai" };
      } catch (err) {
        console.error(`[processSceneTake ${takeId}] visual review failed`, err);
        review = { ...review, notes: [...review.notes, "No se pudo hacer la revisión visual de esta toma."] };
      }
    }

    await prisma.sceneTake.update({
      where: { id: takeId },
      data: {
        status: "ready",
        durationSeconds,
        hasAudio,
        keepIntervals: JSON.stringify(keep),
        transcript: transcript ? JSON.stringify(transcript) : null,
        review: JSON.stringify(review),
      },
    });
  } catch (err) {
    const message = shortErrorMessage(err, "Error al procesar la toma.");
    console.error(`[processSceneTake ${takeId}]`, err);
    await prisma.sceneTake
      .update({ where: { id: takeId }, data: { status: "error", errorMessage: message } })
      .catch(() => {});
  }
}
