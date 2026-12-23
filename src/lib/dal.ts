import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { accountActive, can, resolveBusinessAccess, type BusinessRole, type Permission } from "@/lib/access";

// Real session check against the database (not just the optimistic cookie
// check in proxy.ts) — this is the check close to the data, per Next.js's
// own auth guidance: proxy.ts alone is not a full authorization solution.
export const requireUser = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }
  return session.user;
});

// The admin's switch for a whole account (/admin). Admins are always enabled.
// What clients pay for is each business (requireBusinessAccess below).
export const requireEnabledAccount = cache(async () => {
  const user = await requireUser();
  if (!accountActive(user)) {
    redirect("/pending");
  }
  return user;
});

export const requireAdmin = cache(async () => {
  const user = await requireUser();
  if (user.role !== "admin") {
    notFound();
  }
  return user;
});

// The one function every business-scoped page/action should call first.
// Composes auth + owner/member check + the business's paid status, so a
// client can never reach, read, or mutate another client's business. Rules
// live in lib/access.ts. `permission` defaults to "work" (what managers can
// do); owner-only actions pass e.g. "manage_settings". An unpaid business
// sends its people to its payment page — only that page (and its actions)
// pass { allowUnpaid: true }.
export async function requireBusinessAccess(
  businessId: string,
  permission: Permission = "work",
  options: { allowUnpaid?: boolean } = {}
) {
  const user = await requireUser();
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    include: {
      user: { select: { role: true, enabled: true } },
      members: { where: { userId: user.id }, select: { userId: true, acceptedAt: true }, take: 1 },
    },
  });
  if (!business) notFound();

  const decision = resolveBusinessAccess(user, business, business.user, business.members[0] ?? null);
  let role: BusinessRole;
  let paid = true;
  if (decision.ok) {
    role = decision.role;
  } else if (decision.reason === "unpaid") {
    if (!options.allowUnpaid) redirect(`/business/${businessId}/billing`);
    role = decision.role;
    paid = false;
  } else {
    if (decision.reason === "owner_not_enabled" && business.userId === user.id) redirect("/pending");
    notFound();
  }
  if (!can(role, permission)) notFound();

  const { user: _owner, members: _members, ...plain } = business;
  void _owner;
  void _members;
  // Courtesy, demo and the platform owner's businesses have no monthly bill;
  // of those, only a courtesy one can buy extra credits.
  const chargeable = business.user.role !== "admin" && !business.isDemo && business.billingOverride !== "blocked";
  return { user, business: plain, role, paid, chargeable };
}

// Better Auth's session user, with our additionalFields (lib/auth.ts).
export type SessionUser = { id: string; email: string; role: string; enabled: boolean };

// Same rules for route handlers, which must answer 404 instead of
// redirecting. Returns null when the user may not use the business.
export async function businessAccessForUser(
  user: SessionUser,
  businessId: string,
  permission: Permission = "work"
) {
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: {
      userId: true,
      paidUntil: true,
      billingOverride: true,
      isDemo: true,
      user: { select: { role: true, enabled: true } },
      members: { where: { userId: user.id }, select: { userId: true, acceptedAt: true }, take: 1 },
    },
  });
  if (!business) return null;
  const decision = resolveBusinessAccess(user, business, business.user, business.members[0] ?? null);
  if (!decision.ok || !can(decision.role, permission)) return null;
  return { role: decision.role };
}

// Businesses the user can open: their own (when their account is active)
// plus the ones they manage for an active owner. Unpaid ones are listed too
// (flagged), so their people can reach the payment page.
export async function listAccessibleBusinesses(user: { id: string; role: string; enabled: boolean }) {
  const businesses = await prisma.business.findMany({
    where: {
      OR: [{ userId: user.id }, { members: { some: { userId: user.id, acceptedAt: { not: null } } } }],
    },
    select: {
      id: true,
      name: true,
      industry: true,
      userId: true,
      isDemo: true,
      paidUntil: true,
      billingOverride: true,
      user: { select: { role: true, enabled: true } },
      members: { where: { userId: user.id }, select: { userId: true, acceptedAt: true }, take: 1 },
    },
    orderBy: { createdAt: "desc" },
  });
  return businesses.flatMap((b) => {
    const decision = resolveBusinessAccess(user, b, b.user, b.members[0] ?? null);
    const role = decision.ok ? decision.role : decision.reason === "unpaid" ? decision.role : null;
    if (!role) return [];
    // Shown in the shell: days left when the subscription ends within 5 days.
    const chargeable = b.user.role !== "admin" && !b.isDemo && b.billingOverride == null;
    const daysLeft =
      chargeable && b.paidUntil ? Math.ceil((b.paidUntil.getTime() - Date.now()) / 86_400_000) : null;
    return [
      {
        id: b.id,
        name: b.name,
        industry: b.industry,
        isDemo: b.isDemo,
        role,
        unpaid: !decision.ok,
        expiresInDays: daysLeft != null && daysLeft <= 5 && daysLeft > 0 ? daysLeft : null,
      },
    ];
  });
}
