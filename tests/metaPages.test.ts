import { beforeEach, describe, expect, it, vi } from "vitest";

const socialPage = vi.hoisted(() => ({ findUnique: vi.fn(), update: vi.fn(), deleteMany: vi.fn(), create: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { socialPage } }));
vi.mock("@/lib/crypto", () => ({ encryptToken: (t: string) => `enc:${t}` }));

import { suggestPageId, syncLinkedPage } from "@/lib/metaPages";

const pages = [
  { id: "1", name: "Marketingai", access_token: "a", instagram_business_account: { id: "ig1", username: "marketing_ai_ec" } },
  { id: "2", name: "OdontoSafe", access_token: "b" },
  { id: "3", name: "ApaChurros", access_token: "c" },
];

beforeEach(() => vi.clearAllMocks());

describe("suggestPageId", () => {
  it("matches the business name ignoring case, spaces and accents", () => {
    expect(suggestPageId(pages, "MarketingAI")).toBe("1");
    expect(suggestPageId(pages, "Apa Chúrros")).toBe("3");
  });
  it("suggests nothing when unclear", () => {
    expect(suggestPageId(pages, "Etherna")).toBeNull();
    expect(suggestPageId(pages, "—")).toBeNull();
    expect(suggestPageId([...pages, { id: "4", name: "Odonto Safe" }], "OdontoSafe")).toBeNull();
  });
});

describe("syncLinkedPage", () => {
  it("never links a page by itself", async () => {
    socialPage.findUnique.mockResolvedValue(null);
    expect(await syncLinkedPage("c", pages)).toBe(false);
    expect(socialPage.create).not.toHaveBeenCalled();
    expect(socialPage.update).not.toHaveBeenCalled();
  });
  it("renews only the linked page, on the same row", async () => {
    socialPage.findUnique.mockResolvedValue({ id: "row", facebookPageId: "1" });
    expect(await syncLinkedPage("c", pages)).toBe(true);
    expect(socialPage.update).toHaveBeenCalledWith({
      where: { id: "row" },
      data: { facebookPageId: "1", name: "Marketingai", pageAccessToken: "enc:a", instagramAccountId: "ig1", instagramUsername: "marketing_ai_ec" },
    });
  });
  it("unlinks a page the account can no longer use, without replacing it", async () => {
    socialPage.findUnique.mockResolvedValue({ id: "row", facebookPageId: "9" });
    expect(await syncLinkedPage("c", pages)).toBe(false);
    expect(socialPage.deleteMany).toHaveBeenCalledWith({ where: { id: "row" } });
    expect(socialPage.create).not.toHaveBeenCalled();
  });
});
