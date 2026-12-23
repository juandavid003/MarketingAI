import { describe, expect, it } from "vitest";
import { MODULE_GROUPS, OVERVIEW, activeLocation, moduleHref, nextTab, sameTabHref, visibleTabs } from "@/components/business/modules";

// Navigation regroup: every old URL still lands in exactly one module/tab.

describe("module navigation", () => {
  const where = (path: string) => {
    const loc = activeLocation(path);
    return loc ? `${loc.module.key}/${loc.tab.key}` : null;
  };

  it("maps each route to its module and tab", () => {
    expect(where("/business/b1")).toBe("overview/overview");
    expect(where("/business/b1/ideas")).toBe("opportunities/ideas");
    expect(where("/business/b1/competitors")).toBe("opportunities/competitors");
    expect(where("/business/b1/campaigns")).toBe("create/campaigns");
    expect(where("/business/b1/campaigns/c1")).toBe("create/campaigns");
    expect(where("/business/b1/pieces/p1")).toBe("create/copywriter");
    expect(where("/business/b1/pieces/p1/creatives")).toBe("create/distribution");
    expect(where("/business/b1/videos/v1")).toBe("create/videos");
    expect(where("/business/b1/publishing")).toBe("distribute/publishing");
    expect(where("/business/b1/links")).toBe("distribute/links");
    expect(where("/business/b1/leads")).toBe("learn/leads");
    expect(where("/business/b1/results")).toBe("learn/results");
    expect(where("/business/b1/team")).toBe("business/team");
    expect(where("/admin")).toBeNull();
  });

  it("no route segment is claimed by two tabs", () => {
    const segments = [OVERVIEW, ...MODULE_GROUPS.flatMap((g) => g.modules)].flatMap((m) =>
      m.tabs.flatMap((t) => [t.path, ...(t.owns ?? [])])
    );
    expect(new Set(segments).size).toBe(segments.length);
  });

  it("every page of the flow says what comes next, and it exists", () => {
    for (const mod of MODULE_GROUPS[0].modules)
      for (const tab of mod.tabs) {
        const next = nextTab(tab);
        expect(next, tab.key).not.toBeNull();
        expect(next!.tab.key).not.toBe(tab.key);
      }
  });

  it("hides owner-only tabs from managers and keeps them out of switch links", () => {
    const business = MODULE_GROUPS.flatMap((g) => g.modules).find((m) => m.key === "business")!;
    expect(visibleTabs(business, "manager").map((t) => t.key)).toEqual(["profile"]);
    expect(moduleHref("b2", business, "manager")).toBe("/business/b2/profile");
    const team = business.tabs.find((t) => t.key === "team")!;
    expect(sameTabHref("b2", team, "manager")).toBe("/business/b2");
    expect(sameTabHref("b2", team, "owner")).toBe("/business/b2/team");
  });
});
