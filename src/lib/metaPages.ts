import { prisma } from "@/lib/prisma";
import { encryptToken } from "@/lib/crypto";
import type { MetaPage } from "@/lib/meta";

// Which Facebook page (and its Instagram) a business publishes on.
//
// A Meta account usually administers the pages of several businesses, so
// connecting it says nothing about which one belongs here. Only the page the
// owner picks is stored (SocialPage, at most one per connection — enforced by
// the database). The rest are read live from Meta to show the picker and are
// never saved, so nothing in the app can publish on them.

const normalized = (name: string) =>
  name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");

// The page named like the business, to preselect it. Null when it isn't clear.
export function suggestPageId(pages: { id: string; name: string }[], businessName: string): string | null {
  const wanted = normalized(businessName);
  const matches = wanted ? pages.filter((p) => normalized(p.name) === wanted) : [];
  return matches.length === 1 ? matches[0].id : null;
}

export function pageData(page: MetaPage) {
  return {
    facebookPageId: page.id,
    name: page.name,
    pageAccessToken: encryptToken(page.access_token),
    instagramAccountId: page.instagram_business_account?.id ?? null,
    instagramUsername: page.instagram_business_account?.username ?? null,
  };
}

// After reconnecting or refreshing: renews the linked page's data, keeping its
// row (scheduled posts point to it). Never links another page; if the account
// no longer has access to the linked one, it is unlinked. Returns whether a
// page is still linked.
export async function syncLinkedPage(connectionId: string, pages: MetaPage[]): Promise<boolean> {
  const linked = await prisma.socialPage.findUnique({ where: { connectionId } });
  if (!linked) return false;
  const fresh = pages.find((p) => p.id === linked.facebookPageId);
  if (!fresh) {
    await prisma.socialPage.deleteMany({ where: { id: linked.id } });
    return false;
  }
  await prisma.socialPage.update({ where: { id: linked.id }, data: pageData(fresh) });
  return true;
}

// Pages already used by the same owner's other businesses: page id → business
// name. Only the same owner's, so no other client's business is revealed.
export async function pagesUsedElsewhere(ownerId: string, businessId: string): Promise<Map<string, string>> {
  const rows = await prisma.socialPage.findMany({
    where: { connection: { business: { userId: ownerId, id: { not: businessId } } } },
    select: { facebookPageId: true, connection: { select: { business: { select: { name: true } } } } },
  });
  return new Map(rows.map((r) => [r.facebookPageId, r.connection.business.name]));
}
