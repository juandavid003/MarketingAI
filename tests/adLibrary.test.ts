import { describe, expect, it } from "vitest";
import { adLibraryPageUrl, parseAdLibraryPageId } from "@/lib/adLibrary";
import { competitorStats } from "@/lib/competitorStats";

describe("parseAdLibraryPageId", () => {
  it("reads the advertiser from its Ad Library link or the bare id", () => {
    expect(parseAdLibraryPageId(adLibraryPageUrl("111302525184964", "EC"))).toBe("111302525184964");
    expect(parseAdLibraryPageId(" 111302525184964 ")).toBe("111302525184964");
  });
  it("rejects searches without an advertiser and other sites", () => {
    expect(parseAdLibraryPageId("https://www.facebook.com/ads/library/?active_status=active&ad_type=political_and_issue_ads&country=EC")).toBeNull();
    expect(parseAdLibraryPageId("https://notfacebook.com/?view_all_page_id=111302525184964")).toBeNull();
    expect(parseAdLibraryPageId("Mi competidor")).toBeNull();
  });
});

it("the advertiser link shows commercial ads, not only political ones", () => {
  expect(new URL(adLibraryPageUrl("12345", "EC")).searchParams.get("ad_type")).toBe("all");
});

it("saved ads don't count as organic posts", () => {
  const base = { source: "manual", likeCount: null, commentsCount: null, postedAt: new Date() };
  const stats = competitorStats([{ ...base, id: "a", mediaType: "AD" }, { ...base, id: "b", mediaType: "REELS" }], null);
  expect(stats.postCount).toBe(1);
});
