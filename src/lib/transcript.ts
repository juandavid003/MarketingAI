// Subtitles. Claude can't hear audio, so there is no transcription: the
// words come from text we already have — the script line of a scene, the
// narration of an AI scene, or what the owner typed for an uploaded video —
// spread over the moments where the voice actually is (silence detection).

export type TranscriptSegment = {
  start: number;
  end: number;
  text: string;
};

export type Transcript = {
  text: string;
  segments: TranscriptSegment[];
};

function pad(n: number, width: number): string {
  return String(Math.floor(n)).padStart(width, "0");
}

function formatSrtTime(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = Math.floor(totalSeconds % 60);
  const ms = Math.round((totalSeconds - Math.floor(totalSeconds)) * 1000);
  return `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)},${pad(ms, 3)}`;
}

// Builds an SRT for a clip trimmed to [offsetSeconds, offsetSeconds + duration],
// re-basing segment timestamps to start at 0.
export function generateSrt(segments: TranscriptSegment[], offsetSeconds = 0): string {
  const relevant = segments
    .map((seg) => ({ start: seg.start - offsetSeconds, end: seg.end - offsetSeconds, text: seg.text }))
    .filter((seg) => seg.end > 0)
    .map((seg) => ({ ...seg, start: Math.max(0, seg.start) }));

  return relevant
    .map((seg, i) => `${i + 1}\r\n${formatSrtTime(seg.start)} --> ${formatSrtTime(seg.end)}\r\n${seg.text}\r\n`)
    .join("\r\n");
}

// Splits a text into subtitle-sized chunks (≤ maxWords, cut at punctuation
// when possible) and lays them over the speech intervals, each chunk taking
// time in proportion to its length. Times are absolute seconds in the clip.
export function scriptTranscript(text: string, speech: [number, number][], maxWords = 6): Transcript {
  const clean = text.replace(/\s+/g, " ").trim();
  const intervals = speech.filter(([s, e]) => e - s > 0.05);
  if (!clean || intervals.length === 0) return { text: clean, segments: [] };

  const chunks: string[] = [];
  let current: string[] = [];
  for (const word of clean.split(" ")) {
    current.push(word);
    if (current.length >= maxWords || (/[.,;:!?…]$/.test(word) && current.length >= 3)) {
      chunks.push(current.join(" "));
      current = [];
    }
  }
  if (current.length) chunks.push(current.join(" "));

  const totalSpeech = intervals.reduce((sum, [s, e]) => sum + (e - s), 0);
  const totalChars = chunks.reduce((sum, c) => sum + c.length, 0);
  // Speech-time (voice only, pauses removed) → clip time.
  const toClip = (t: number): number => {
    let left = t;
    for (const [s, e] of intervals) {
      if (left <= e - s) return s + left;
      left -= e - s;
    }
    return intervals[intervals.length - 1][1];
  };

  let at = 0;
  const segments = chunks.map((chunk) => {
    const len = (chunk.length / totalChars) * totalSpeech;
    const seg = { start: round2(toClip(at)), end: round2(toClip(at + len)), text: chunk };
    at += len;
    return seg;
  });
  return { text: clean, segments };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
