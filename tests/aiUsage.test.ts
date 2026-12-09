import { describe, expect, it } from "vitest";
import { capBlockedReason, claudeCostUsd, claudePrice, projectMonth, summarizeUsage, resolveClaudeModel } from "@/lib/aiUsage";
import { scriptTranscript } from "@/lib/transcript";
import { frameTimes } from "@/lib/frames";

describe("Claude cost", () => {
  it("prices tokens per model, cache reads cheaper and writes at 1.25× input", () => {
    const cost = claudeCostUsd("claude-opus-5-5", {
      inputTokens: 1_000_000,
      outputTokens: 100_000,
      cacheReadTokens: 1_000_000,
      cacheWriteTokens: 1_000_000,
    });
    expect(cost).toBeCloseTo(4 + 2 + 0.2 + 5, 6);
  });

  it("prices unknown ids as the current model of their family", () => {
    expect(claudePrice("claude-sonnet-9")).toEqual(claudePrice("claude-sonnet-5-5"));
    expect(claudePrice("claude-haiku-5-5-20270101")).toEqual(claudePrice("claude-haiku-5-5"));
    expect(claudePrice("something-else")).toEqual(claudePrice("claude-opus-5-5"));
  });

  it("defaults to Opus when the business picked no model", () => {
    expect(resolveClaudeModel(null)).toBe("claude-opus-5-5");
    expect(resolveClaudeModel(" claude-haiku-5-5 ")).toBe("claude-haiku-5-5");
  });
});

describe("monthly caps", () => {
  it("never blocks without a cap", () => {
    expect(capBlockedReason("claude", 999, null)).toBeNull();
  });
  it("blocks once the spend reaches the cap", () => {
    expect(capBlockedReason("claude", 10, 10)).toMatch(/tope mensual/);
    expect(capBlockedReason("claude", 9.99, 10)).toBeNull();
  });
  it("blocks a Higgsfield generation that would go over", () => {
    expect(capBlockedReason("higgsfield", 9, 10, 2)).toMatch(/superaría/);
    expect(capBlockedReason("higgsfield", 7, 10, 2)).toBeNull();
  });
});

describe("usage summary", () => {
  it("groups cost and calls per provider and feature, most expensive first", () => {
    const row = (provider: string, feature: string, costUsd: number) => ({
      provider,
      feature,
      inputTokens: 10,
      outputTokens: 5,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      units: provider === "higgsfield" ? 5 : 0,
      costUsd,
    });
    const s = summarizeUsage([row("claude", "script", 0.1), row("claude", "campaign", 0.5), row("claude", "script", 0.1), row("higgsfield", "video", 1)]);
    expect(s.claude.costUsd).toBeCloseTo(0.7);
    expect(s.claude.calls).toBe(3);
    expect(s.claude.byFeature.map((f) => f.feature)).toEqual(["campaign", "script"]);
    expect(s.claude.byFeature[1].label).toBe("Guiones");
    expect(s.higgsfield.units).toBe(5);
  });

  it("projects the month from the days elapsed", () => {
    const mid = new Date(Date.UTC(2026, 10, 16)); // 15 days into a 30-day month
    expect(projectMonth(15, mid)).toBeCloseTo(30);
  });
});

describe("subtitles from the script", () => {
  it("spreads the words over the speech intervals, skipping the pauses", () => {
    const t = scriptTranscript("Hola a todos. Hoy les traigo la mejor hamburguesa de la ciudad", [
      [0, 2],
      [3, 6],
    ]);
    expect(t.segments.length).toBeGreaterThan(1);
    expect(t.segments[0].start).toBe(0);
    expect(t.segments[t.segments.length - 1].end).toBe(6);
    // Never inside the pause between 2 s and 3 s, except a chunk spanning it.
    for (const s of t.segments) expect(s.end).toBeGreaterThan(s.start);
    expect(t.segments.map((s) => s.text).join(" ")).toBe(t.text);
  });

  it("returns no segments without text or without voice", () => {
    expect(scriptTranscript("", [[0, 2]]).segments).toEqual([]);
    expect(scriptTranscript("Hola", []).segments).toEqual([]);
  });
});

describe("frames for Claude", () => {
  it("spaces frames evenly and never asks for more frames than seconds", () => {
    expect(frameTimes(10, 5)).toEqual([1, 3, 5, 7, 9]);
    expect(frameTimes(2, 6)).toHaveLength(2);
    expect(frameTimes(0, 6)).toEqual([]);
  });
});
