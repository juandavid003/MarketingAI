import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));

const { addMonths, periodFor, subscriptionStatus, formatUsd } = await import("@/lib/billing");
const { reminderStageDue } = await import("@/lib/billingReminders");

const day = 86_400_000;
const NOW = new Date("2026-12-14T12:00:00Z");

describe("billing periods", () => {
  it("adds calendar months, clamping to the month's end", () => {
    expect(addMonths(new Date("2026-01-31T10:00:00Z"), 1).toISOString()).toBe("2026-02-28T10:00:00.000Z");
    expect(addMonths(new Date("2026-12-14T10:00:00Z"), 1).toISOString()).toBe("2027-01-14T10:00:00.000Z");
    expect(addMonths(new Date("2026-03-15T00:00:00Z"), 12).toISOString()).toBe("2027-03-15T00:00:00.000Z");
  });

  it("starts today when expired or never paid", () => {
    expect(periodFor(null, 1, NOW).start).toEqual(NOW);
    expect(periodFor(new Date(NOW.getTime() - 3 * day), 1, NOW).start).toEqual(NOW);
  });

  it("paying early stacks on top, without losing days", () => {
    const until = new Date(NOW.getTime() + 4 * day);
    const { start, end } = periodFor(until, 1, NOW);
    expect(start).toEqual(until);
    expect(end).toEqual(addMonths(until, 1));
  });
});

describe("subscriptionStatus", () => {
  const base = { paidUntil: null, billingOverride: null, isDemo: false };
  it("reports active with days left", () => {
    const s = subscriptionStatus({ ...base, paidUntil: new Date(NOW.getTime() + 2.5 * day) }, "client", NOW);
    expect(s).toMatchObject({ kind: "active", daysLeft: 3 });
  });
  it("reports expired, never, free, blocked, admin", () => {
    expect(subscriptionStatus({ ...base, paidUntil: new Date(NOW.getTime() - day) }, "client", NOW).kind).toBe("expired");
    expect(subscriptionStatus(base, "client", NOW).kind).toBe("never");
    expect(subscriptionStatus({ ...base, billingOverride: "free" }, "client", NOW).kind).toBe("free");
    expect(subscriptionStatus({ ...base, billingOverride: "blocked" }, "admin", NOW).kind).toBe("blocked");
    expect(subscriptionStatus(base, "admin", NOW).kind).toBe("owner_admin");
  });
});

describe("reminderStageDue", () => {
  const at = (days: number) => new Date(NOW.getTime() + days * day);
  it("sends each reminder once, in order", () => {
    expect(reminderStageDue(at(10), 0, NOW)).toBe(0);
    expect(reminderStageDue(at(4.5), 0, NOW)).toBe(1);
    expect(reminderStageDue(at(4.5), 1, NOW)).toBe(0);
    expect(reminderStageDue(at(0.5), 1, NOW)).toBe(2);
    expect(reminderStageDue(at(-1), 2, NOW)).toBe(3);
    expect(reminderStageDue(at(-1), 3, NOW)).toBe(0);
  });
  it("jumps straight to the latest stage if the server was down", () => {
    expect(reminderStageDue(at(-2), 0, NOW)).toBe(3);
  });
});

describe("formatUsd", () => {
  it("formats cents", () => {
    expect(formatUsd(9900)).toBe("$99");
    expect(formatUsd(19800)).toBe("$198");
    expect(formatUsd(9950)).toBe("$99.50");
  });
});
