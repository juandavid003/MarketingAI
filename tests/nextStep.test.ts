import { describe, expect, it } from "vitest";
import { nextStep } from "@/lib/nextStep";
import { funnelStep } from "@/lib/campaignFunnel";

const zero = { pieces: 0, planned: 0, published: 0, links: 0, clicks: 0, leads: 0, won: 0, value: 0 };
const ready = { isOwner: true, newLeads: 0, profilePercent: 90, outOfCredits: false, campaigns: 1, connected: true, latest: null, scheduled: 3 };

describe("the next step of a business", () => {
  it("people waiting for an answer come first", () => {
    expect(nextStep({ ...ready, newLeads: 2, profilePercent: 10 }).href).toBe("leads?status=new");
  });
  it("follows the setup in order", () => {
    expect(nextStep({ ...ready, profilePercent: 20, campaigns: 0, connected: false }).href).toBe("profile");
    expect(nextStep({ ...ready, outOfCredits: true, campaigns: 0 }).href).toBe("billing#creditos");
    expect(nextStep({ ...ready, campaigns: 0, connected: false }).href).toBe("#objetivo");
    expect(nextStep({ ...ready, connected: false }).href).toBe("connections");
  });
  it("never sends a manager to the owner's pages", () => {
    for (const outOfCredits of [true, false])
      for (const campaigns of [0, 1]) expect(nextStep({ ...ready, isOwner: false, connected: false, outOfCredits, campaigns }).href).not.toMatch(/billing|connections/);
  });
  it("continues the newest campaign, then the calendar, then the results", () => {
    const latest = { title: "Navidad", step: funnelStep(zero, "c1") };
    expect(nextStep({ ...ready, latest })).toMatchObject({ stage: 2, href: "campaigns/c1" });
    expect(nextStep({ ...ready, scheduled: 0 }).href).toBe("calendar");
    expect(nextStep(ready).href).toBe("results");
  });
});
