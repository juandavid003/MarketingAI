// Who may do what on a business — pure functions, no I/O, so the rules are
// unit-tested (tests/access.test.ts) and lib/dal.ts only loads the rows.
//
// - owner: Business.userId. Everything.
// - manager ("encargado de redes"): invited by the owner (BusinessMember,
//   accepted). Day-to-day work — ideas, scripts, videos, publishing, links,
//   leads, results — but not the business's keys, social connections or
//   members.
// - The platform admin has no access to clients' businesses through this
//   path; /admin is separate.
//
// Access is paid per business (lib/billing.ts): a business is usable while
// it's paid (paidUntil in the future), on courtesy ("free"), a demo, or owned
// by the platform admin. Unpaid, its owner and managers only reach its
// payment page. The admin can also switch off a whole account (an owner whose
// account isn't enabled closes all their businesses) or block one business.
// A manager's own `enabled` flag doesn't matter — they don't pay.

export type BusinessRole = "owner" | "manager";

export type Permission =
  | "work" // create/edit content, upload, publish, links, leads
  | "manage_settings" // AI keys, profile-level destructive settings
  | "manage_connections" // Meta connect/disconnect, ad account
  | "manage_members";

const ROLE_PERMISSIONS: Record<BusinessRole, ReadonlySet<Permission>> = {
  owner: new Set<Permission>(["work", "manage_settings", "manage_connections", "manage_members"]),
  manager: new Set<Permission>(["work"]),
};

export type AccessUser = { id: string; role: string; enabled: boolean };
export type AccessBusiness = {
  userId: string;
  paidUntil: Date | null;
  billingOverride: string | null;
  isDemo: boolean;
};
export type AccessMembership = { userId: string | null; acceptedAt: Date | null } | null;

export type AccessDecision =
  | { ok: true; role: BusinessRole }
  | { ok: false; reason: "not_member" | "owner_not_enabled" }
  | { ok: false; reason: "unpaid"; role: BusinessRole };

export function accountActive(user: { role: string; enabled: boolean }): boolean {
  return user.role === "admin" || user.enabled;
}

// Is this business's subscription in good standing?
export function businessPaid(
  business: Omit<AccessBusiness, "userId">,
  owner: { role: string } | null,
  now: Date = new Date()
): boolean {
  if (business.billingOverride === "blocked") return false;
  if (owner?.role === "admin" || business.isDemo || business.billingOverride === "free") return true;
  return business.paidUntil != null && business.paidUntil.getTime() > now.getTime();
}

export function resolveBusinessAccess(
  user: AccessUser,
  business: AccessBusiness,
  owner: { role: string; enabled: boolean } | null,
  membership: AccessMembership,
  now: Date = new Date()
): AccessDecision {
  let role: BusinessRole | null = null;
  if (business.userId === user.id) {
    role = "owner";
  } else if (membership && membership.userId === user.id && membership.acceptedAt) {
    role = "manager";
  }
  if (!role) return { ok: false, reason: "not_member" };
  if (!owner || !accountActive(owner)) return { ok: false, reason: "owner_not_enabled" };
  if (!businessPaid(business, owner, now)) return { ok: false, reason: "unpaid", role };
  return { ok: true, role };
}

export function can(role: BusinessRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}

export const ROLE_LABEL: Record<BusinessRole, string> = {
  owner: "Dueño",
  manager: "Encargado de redes",
};
