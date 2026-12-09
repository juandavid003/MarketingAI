import "server-only";
import { prisma } from "@/lib/prisma";
import { shortErrorMessage } from "@/lib/errors";
import { toAiBusiness } from "@/lib/businessContext";
import { businessClaude } from "@/lib/claude";
import { extractFrames } from "@/lib/frames";
import { extractThumbnail } from "@/lib/video";
import { scriptTranscript, type Transcript } from "@/lib/transcript";
import {
  planVideoEdit,
  planCaption,
  clipKeepToCut,
  EDIT_PLATFORMS,
} from "@/lib/aiVideoEdit";
import {
  renderNormalizedScene,
  concatScenes,
  renderFinal,
  buildAssemblyCues,
  cuesToAss,
  hexToAssColor,
  firstBrandColor,
  probeMedia,
  detectSilences,
  keepIntervalsFromSilences,
  totalLength,
  overlayWindow,
  type Cue,
} from "@/lib/videoEdit";
import { storageKey, localPath, ensureParentDir, saveBuffer, deleteStored } from "@/lib/storage";

// Runs one "Editar con IA" request (VideoEdit row, created as "planning" by
// the action): Claude, looking at frames, plans the edit → each cut is normalized to
// 1080x1920 (pauses inside it removed if asked) → cuts joined in the AI's
// order → subtitles, hook at the start, CTA at the end and logo burned in →
// a new VideoVersion on the same VideoAsset, ready to publish.

export const EDIT_STALL_AFTER_MS = 30 * 60 * 1000;

export function isEditStalled(edit: { status: string; updatedAt: Date }): boolean {
  return (
    (edit.status === "planning" || edit.status === "rendering") &&
    Date.now() - edit.updatedAt.getTime() > EDIT_STALL_AFTER_MS
  );
}

const VERTICAL = { width: 1080, height: 1920 };

// Frames Claude looks at to choose the moments (spread over the video).
const EDIT_FRAMES = 16;

export async function runAiVideoEdit(editId: string): Promise<void> {
  let tmpPrefix: string | null = null;
  try {
    const edit = await prisma.videoEdit.findUniqueOrThrow({
      where: { id: editId },
      include: { videoAsset: { include: { business: { include: { products: true } } } } },
    });
    const asset = edit.videoAsset;
    const { business } = asset;
    if (!(edit.platform in EDIT_PLATFORMS)) throw new Error("Red no soportada.");
    if (asset.originalDeletedAt) throw new Error("El video original ya se borró; vuelve a subirlo para editarlo.");
    const ai = businessClaude(business);
    if (!ai) throw new Error("Falta tu API key de Claude en Negocio → Claves y consumo.");

    const inputPath = localPath(asset.originalPath);
    const { durationSeconds, hasAudio } = await probeMedia(inputPath);
    const speechAll = hasAudio
      ? keepIntervalsFromSilences(await detectSilences(inputPath, durationSeconds), durationSeconds)
      : [];
    // Words only when the owner typed them (old assets may have a Whisper
    // transcript); otherwise the voice moments without text.
    const saved = asset.transcript ? (JSON.parse(asset.transcript) as Transcript) : null;
    const segments =
      saved?.segments.length
        ? saved.segments
        : asset.spokenText?.trim()
          ? scriptTranscript(asset.spokenText, speechAll).segments
          : speechAll.map(([start, end]) => ({ start, end, text: "" }));

    const runId = edit.id.slice(-8);
    tmpPrefix = storageKey(business.id, "videos", asset.id, "edits", runId, "tmp");
    const outKey = (name: string) => storageKey(business.id, "videos", asset.id, "edits", runId, name);

    // 1) Plan.
    const frames = await extractFrames(inputPath, Math.min(durationSeconds, 300), EDIT_FRAMES);
    const plan = await planVideoEdit({
      ai,
      model: edit.model,
      business: toAiBusiness(business),
      platform: edit.platform,
      segments,
      durationSeconds,
      instructions: edit.instructions,
      frames,
    });
    await prisma.videoEdit.update({ where: { id: edit.id }, data: { status: "rendering", plan: JSON.stringify(plan) } });

    // 2) Render each cut (optionally without its pauses) and its subtitles.
    const speech = edit.removeSilences && hasAudio ? speechAll : null;
    const cutPaths: string[] = [];
    const cues: Cue[] = [];
    let offset = 0;
    for (const [i, cut] of plan.cuts.entries()) {
      const keep = speech ? clipKeepToCut(speech, cut) : [cut];
      const key = `${tmpPrefix}/cut-${i + 1}.mp4`;
      await ensureParentDir(key);
      await renderNormalizedScene({ inputPath, outputPath: localPath(key), keep, hasAudio, ...VERTICAL });
      const { durationSeconds: rendered } = await probeMedia(localPath(key));
      cues.push(
        ...buildAssemblyCues([
          {
            offsetSeconds: offset,
            lengthSeconds: Math.min(rendered, totalLength(keep) + 0.1),
            keep,
            segments: segments.filter((seg) => seg.text),
            onScreenText: "",
          },
        ])
      );
      offset += rendered;
      cutPaths.push(localPath(key));
    }
    const [hs, he] = overlayWindow("start", offset);
    const [cs, ce] = overlayWindow("end", offset);
    if (plan.hook) cues.push({ start: hs, end: he, text: plan.hook, top: true });
    if (plan.cta) cues.push({ start: cs, end: ce, text: plan.cta, top: true });
    cues.sort((a, b) => a.start - b.start);

    // 3) Join, burn subtitles + hook/CTA + logo.
    const joinedKey = `${tmpPrefix}/joined.mp4`;
    await concatScenes(cutPaths, localPath(`${tmpPrefix}/list.txt`), localPath(joinedKey));
    const assKey = outKey("subtitles.ass");
    await saveBuffer(
      assKey,
      Buffer.from(cuesToAss(cues, { ...VERTICAL, brandAssColor: hexToAssColor(firstBrandColor(business.brandColors)) }), "utf8")
    );
    const finalKey = outKey("final-9x16.mp4");
    const thumbKey = outKey("thumb.jpg");
    await renderFinal({
      inputPath: localPath(joinedKey),
      outputPath: localPath(finalKey),
      assPath: cues.length > 0 ? localPath(assKey) : null,
      logoPath: business.logoPath ? localPath(business.logoPath) : null,
    });
    await extractThumbnail({ inputPath: localPath(finalKey), outputPath: localPath(thumbKey), atSeconds: 0.5 });
    const { durationSeconds: finalSeconds } = await probeMedia(localPath(finalKey));

    await prisma.$transaction(async (tx) => {
      const version = await tx.videoVersion.create({
        data: {
          videoAssetId: asset.id,
          label: `Claude · ${EDIT_PLATFORMS[edit.platform].label}`,
          outputPath: finalKey,
          thumbnailPath: thumbKey,
          hook: plan.hook || null,
          cta: plan.cta || null,
          caption: planCaption(plan) || null,
          startSeconds: 0,
          endSeconds: finalSeconds,
        },
      });
      await tx.videoEdit.update({
        where: { id: edit.id },
        data: { status: "ready", errorMessage: null, videoVersionId: version.id },
      });
    });
  } catch (err) {
    const message = shortErrorMessage(err, "Error al editar el video con IA.");
    console.error(`[runAiVideoEdit ${editId}]`, err);
    await prisma.videoEdit
      .update({ where: { id: editId }, data: { status: "error", errorMessage: message } })
      .catch(() => {});
  } finally {
    if (tmpPrefix) await deleteStored(tmpPrefix).catch(() => {});
  }
}
