import { describe, it, expect, afterEach } from "vitest";
import { chunkPlan, pickPrivacy, tiktokPermalink } from "@/lib/social/tiktok";
import { shortsTitle } from "@/lib/social/youtube";
import { parseDestination } from "@/lib/publishing";

const MB = 1024 * 1024;

describe("TikTok upload", () => {
  afterEach(() => {
    delete process.env.TIKTOK_AUDITED;
  });

  it("sends small videos in one chunk and big ones in 10 MB chunks", () => {
    expect(chunkPlan(20 * MB)).toEqual({ chunkSize: 20 * MB, count: 1 });
    expect(chunkPlan(64 * MB)).toEqual({ chunkSize: 64 * MB, count: 1 });
    expect(chunkPlan(95 * MB)).toEqual({ chunkSize: 10 * MB, count: 9 }); // last chunk carries 15 MB
  });

  it("posts privately until the app is audited", () => {
    expect(pickPrivacy(["PUBLIC_TO_EVERYONE", "SELF_ONLY"])).toBe("SELF_ONLY");
    process.env.TIKTOK_AUDITED = "true";
    expect(pickPrivacy(["PUBLIC_TO_EVERYONE", "SELF_ONLY"])).toBe("PUBLIC_TO_EVERYONE");
    expect(pickPrivacy(["FOLLOWER_OF_CREATOR"])).toBe("FOLLOWER_OF_CREATOR");
  });

  it("builds the post link", () => {
    expect(tiktokPermalink("mitienda", "123")).toBe("https://www.tiktok.com/@mitienda/video/123");
    expect(tiktokPermalink("mitienda", null)).toBe("https://www.tiktok.com/@mitienda");
  });
});

describe("YouTube Shorts title", () => {
  it("uses the given title and adds #Shorts", () => {
    expect(shortsTitle("Pizza 2x1 hoy", "x")).toBe("Pizza 2x1 hoy #Shorts");
    expect(shortsTitle("Promo #shorts", "x")).toBe("Promo #shorts");
  });

  it("falls back to the first line of the caption without hashtags or < >", () => {
    expect(shortsTitle(null, "#promo\n¡Llegó <la> promo! #pizza\nmás texto")).toBe("¡Llegó la promo! #Shorts");
  });

  it("never passes 100 characters", () => {
    expect(shortsTitle("a".repeat(150), "").length).toBeLessThanOrEqual(100);
  });
});

describe("parseDestination", () => {
  it("reads TikTok and YouTube accounts", () => {
    expect(parseDestination("tt:acc1")).toEqual({ target: "tiktok", platformAccountId: "acc1", platform: "tiktok" });
    expect(parseDestination("yt:acc2")).toEqual({ target: "youtube_shorts", platformAccountId: "acc2", platform: "youtube" });
    expect(parseDestination("manual:tiktok")).toEqual({ target: "manual", platform: "tiktok" });
  });
});
