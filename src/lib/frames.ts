import "server-only";
import { execFile } from "child_process";
import { promisify } from "util";
import { mkdtemp, readFile, rm } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { ffmpegPath } from "@/lib/video";
import type { ClaudeImage } from "@/lib/claude";

// Claude sees images, not video: to "watch" a take or an uploaded video we
// send a handful of small JPEG frames, each labeled with its second. Evenly
// spaced, 512 px on the long side — enough to judge framing, light, focus
// and content at a few cents per video.

const execFileAsync = promisify(execFile);

export function frameTimes(durationSeconds: number, count: number): number[] {
  if (durationSeconds <= 0 || count <= 0) return [];
  const n = Math.max(1, Math.min(count, Math.ceil(durationSeconds)));
  const step = durationSeconds / n;
  return Array.from({ length: n }, (_, i) => Math.round((step / 2 + i * step) * 10) / 10);
}

export async function extractFrames(
  inputPath: string,
  durationSeconds: number,
  count: number,
  label: (seconds: number) => string = (s) => `Fotograma en el segundo ${s.toFixed(1)}:`
): Promise<ClaudeImage[]> {
  const dir = await mkdtemp(join(tmpdir(), "frames-"));
  try {
    const frames: ClaudeImage[] = [];
    for (const [i, t] of frameTimes(durationSeconds, count).entries()) {
      const out = join(dir, `f${i}.jpg`);
      await execFileAsync(
        ffmpegPath(),
        ["-y", "-ss", String(t), "-i", inputPath, "-frames:v", "1", "-vf", "scale='if(gt(iw,ih),512,-2)':'if(gt(iw,ih),-2,512)'", "-q:v", "5", out],
        { maxBuffer: 1024 * 1024 * 8 }
      ).catch(() => null); // a frame past the end is skipped, not fatal
      const data = await readFile(out).catch(() => null);
      if (data) frames.push({ mediaType: "image/jpeg", data: data.toString("base64"), caption: label(t) });
    }
    return frames;
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
