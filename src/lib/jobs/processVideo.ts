import "server-only";
import { prisma } from "@/lib/prisma";
import { analyzeUploadedVideo } from "@/lib/ai";
import { businessClaude } from "@/lib/claude";
import { extractFrames } from "@/lib/frames";
import { toAiBusiness } from "@/lib/businessContext";
import { scriptTranscript, generateSrt } from "@/lib/transcript";
import { probeMedia, detectSilences, keepIntervalsFromSilences } from "@/lib/videoEdit";
import { renderVerticalClip, extractThumbnail } from "@/lib/video";
import { storageKey, localPath, saveBuffer } from "@/lib/storage";

// Background video pipeline: find the voice → Claude looks at frames and
// picks the clip → render clip (+ subtitles if the owner typed what is said)
// + thumbnail.
//
// Scheduled with next/server's after() from the upload action, so the upload
// request returns immediately and this runs in the same Node process
// afterwards. State lives in VideoAsset.status, which the video page polls.
//
// Known limit (see docs/TECHNICAL_ARCHITECTURE.md §7): a server restart mid-
// job leaves the asset in an intermediate status. isStalled() detects that
// and the page offers "Reintentar", which re-runs this from the original —
// every step overwrites its outputs, so a re-run is safe.

export const IN_PROGRESS_STATUSES = ["uploaded", "transcribing", "analyzing", "rendering"] as const;
const STALL_AFTER_MS = 30 * 60 * 1000;

export function isStalled(asset: { status: string; updatedAt: Date }): boolean {
  return (
    (IN_PROGRESS_STATUSES as readonly string[]).includes(asset.status) &&
    Date.now() - asset.updatedAt.getTime() > STALL_AFTER_MS
  );
}

export async function processVideoAsset(videoAssetId: string): Promise<void> {
  // Claim the job atomically so a double-submit or a retry racing an old run
  // can't process the same asset twice.
  const claimed = await prisma.videoAsset.updateMany({
    where: { id: videoAssetId, status: "uploaded" },
    data: { status: "transcribing", errorMessage: null },
  });
  if (claimed.count === 0) return;

  try {
    const asset = await prisma.videoAsset.findUniqueOrThrow({
      where: { id: videoAssetId },
      include: { business: { include: { products: true } } },
    });
    const { business } = asset;

    const ai = businessClaude(business);
    if (!ai) throw new Error("Configura tu API key de Claude antes de editar video.");

    const originalDiskPath = localPath(asset.originalPath);
    const assetKey = (name: string) => storageKey(business.id, "videos", asset.id, name);

    const { durationSeconds, hasAudio } = await probeMedia(originalDiskPath);
    await prisma.videoAsset.update({ where: { id: asset.id }, data: { durationSeconds } });

    const speech = hasAudio
      ? keepIntervalsFromSilences(await detectSilences(originalDiskPath, durationSeconds), durationSeconds)
      : [];
    const transcript = asset.spokenText?.trim() ? scriptTranscript(asset.spokenText, speech) : null;

    await prisma.videoAsset.update({
      where: { id: asset.id },
      data: { transcript: transcript ? JSON.stringify(transcript) : null, status: "analyzing" },
    });

    const frames = await extractFrames(originalDiskPath, durationSeconds, 16);
    const { content: analysis } = await analyzeUploadedVideo({
      ai,
      business: toAiBusiness(business),
      frames,
      speech,
      spokenText: asset.spokenText,
      totalDurationSeconds: durationSeconds,
    });

    await prisma.videoAsset.update({ where: { id: asset.id }, data: { status: "rendering" } });

    let srtKey: string | null = null;
    if (transcript && transcript.segments.length > 0) {
      srtKey = assetKey("clip.srt");
      await saveBuffer(srtKey, Buffer.from(generateSrt(transcript.segments, analysis.startSeconds), "utf8"));
    }

    const outputKey = assetKey("version-1.mp4");
    await renderVerticalClip({
      inputPath: originalDiskPath,
      outputPath: localPath(outputKey),
      startSeconds: analysis.startSeconds,
      endSeconds: analysis.endSeconds,
      srtPath: srtKey ? localPath(srtKey) : undefined,
    });

    const thumbnailKey = assetKey("thumbnail.jpg");
    await extractThumbnail({
      inputPath: localPath(outputKey),
      outputPath: localPath(thumbnailKey),
      atSeconds: Math.min(1, analysis.endSeconds - analysis.startSeconds),
    });

    await prisma.$transaction([
      // A retry after a crash between these two writes must not duplicate.
      // Only the automatic version: "Editar con IA" versions stay.
      prisma.videoVersion.deleteMany({
        where: { videoAssetId: asset.id, label: "Versión 1", publishedVideos: { none: {} } },
      }),
      prisma.videoVersion.create({
        data: {
          videoAssetId: asset.id,
          label: "Versión 1",
          outputPath: outputKey,
          thumbnailPath: thumbnailKey,
          hook: analysis.hook,
          cta: analysis.cta,
          startSeconds: analysis.startSeconds,
          endSeconds: analysis.endSeconds,
        },
      }),
      prisma.videoAsset.update({ where: { id: asset.id }, data: { status: "ready" } }),
    ]);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error desconocido al procesar el video.";
    console.error(`[processVideoAsset ${videoAssetId}]`, err);
    await prisma.videoAsset
      .update({ where: { id: videoAssetId }, data: { status: "error", errorMessage: message } })
      .catch(() => {});
  }
}
