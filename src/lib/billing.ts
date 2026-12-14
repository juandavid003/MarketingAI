import "server-only";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { sendEmail } from "@/lib/email";
import { publicBaseUrl } from "@/lib/links";
import { reminderStageDue } from "@/lib/billingReminders";

// Subscriptions: $99 a month per business (the admin can change the price
// in /admin). Each approved Payment extends Business.paidUntil by its months:
// from today if it had expired, from paidUntil if it's renewed early, so
// paying ahead never loses days. Access rules: lib/access.ts.

export const DEFAULT_PRICE_CENTS = 9900;

export type BillingSettings = { priceCents: number; transferDetails: string };

export async function getBillingSettings(): Promise<BillingSettings> {
  const rows = await prisma.appSetting.findMany({ where: { key: { in: ["price_cents", "transfer_details"] } } });
  const get = (k: string) => rows.find((r) => r.key === k)?.value;
  const price = Number(get("price_cents"));
  return {
    priceCents: Number.isInteger(price) && price > 0 ? price : DEFAULT_PRICE_CENTS,
    transferDetails: get("transfer_details") ?? "",
  };
}

export async function saveBillingSettings(settings: BillingSettings): Promise<void> {
  await prisma.$transaction([
    prisma.appSetting.upsert({
      where: { key: "price_cents" },
      create: { key: "price_cents", value: String(settings.priceCents) },
      update: { value: String(settings.priceCents) },
    }),
    prisma.appSetting.upsert({
      where: { key: "transfer_details" },
      create: { key: "transfer_details", value: settings.transferDetails },
      update: { value: settings.transferDetails },
    }),
  ]);
}

export function formatUsd(cents: number): string {
  return `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

// Same day next month(s), clamped to the month's last day (Jan 31 → Feb 28).
export function addMonths(date: Date, months: number): Date {
  const d = new Date(date.getTime());
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, lastDay));
  return d;
}

// The period a payment covers, given the business's current paidUntil.
export function periodFor(paidUntil: Date | null, months: number, now: Date = new Date()): { start: Date; end: Date } {
  const start = paidUntil && paidUntil.getTime() > now.getTime() ? paidUntil : now;
  return { start, end: addMonths(start, months) };
}

// Replays a business's approved payments in the order they were approved,
// each one extending from where the previous left off (or from its own
// approval date if there was a gap). Used after deleting a payment, so
// paidUntil and every period are recalculated as if it never existed.
export function replayPeriods(
  payments: { id: string; months: number; approvedAt: Date }[]
): { id: string; start: Date; end: Date }[] {
  let paidUntil: Date | null = null;
  return [...payments]
    .sort((a, b) => a.approvedAt.getTime() - b.approvedAt.getTime())
    .map((p) => {
      const { start, end } = periodFor(paidUntil, p.months, p.approvedAt);
      paidUntil = end;
      return { id: p.id, start, end };
    });
}

export async function recalculateBusinessPeriod(businessId: string): Promise<Date | null> {
  const approved = await prisma.payment.findMany({
    where: { businessId, status: "approved" },
    select: { id: true, months: true, reviewedAt: true, createdAt: true },
  });
  const periods = replayPeriods(approved.map((p) => ({ id: p.id, months: p.months, approvedAt: p.reviewedAt ?? p.createdAt })));
  const paidUntil = periods.at(-1)?.end ?? null;
  await prisma.$transaction([
    ...periods.map((p) =>
      prisma.payment.update({ where: { id: p.id }, data: { periodStart: p.start, periodEnd: p.end } })
    ),
    // Reminders: treat the stage already due as sent, so a correction
    // doesn't fire an email by itself.
    prisma.business.update({
      where: { id: businessId },
      data: { paidUntil, reminderStage: paidUntil ? reminderStageDue(paidUntil, 0) : 0 },
    }),
  ]);
  return paidUntil;
}

export type SubscriptionStatus =
  | { kind: "active"; until: Date; daysLeft: number }
  | { kind: "expired"; since: Date }
  | { kind: "never" }
  | { kind: "free" }
  | { kind: "blocked" }
  | { kind: "owner_admin" }
  | { kind: "demo" };

export function subscriptionStatus(
  business: { paidUntil: Date | null; billingOverride: string | null; isDemo: boolean },
  ownerRole: string,
  now: Date = new Date()
): SubscriptionStatus {
  if (business.billingOverride === "blocked") return { kind: "blocked" };
  if (ownerRole === "admin") return { kind: "owner_admin" };
  if (business.isDemo) return { kind: "demo" };
  if (business.billingOverride === "free") return { kind: "free" };
  if (!business.paidUntil) return { kind: "never" };
  if (business.paidUntil.getTime() > now.getTime()) {
    return { kind: "active", until: business.paidUntil, daysLeft: Math.ceil((business.paidUntil.getTime() - now.getTime()) / 86_400_000) };
  }
  return { kind: "expired", since: business.paidUntil };
}

// Approves a pending payment and extends its business, once (concurrent
// callbacks / double clicks can't extend twice). Returns false when the
// payment was no longer pending.
export async function approvePayment(
  paymentId: string,
  reviewer: { id: string; email?: string | null } | null,
  extra: { reference?: string | null; providerTransactionId?: string | null } = {}
): Promise<boolean> {
  const now = new Date();
  const approved = await prisma.$transaction(async (tx) => {
    const claimed = await tx.payment.updateMany({
      where: { id: paymentId, status: "pending" },
      data: { status: "approved", reviewedAt: now, reviewedBy: reviewer?.email ?? "sistema" },
    });
    if (claimed.count === 0) return null;
    const payment = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
    const business = await tx.business.findUniqueOrThrow({ where: { id: payment.businessId } });
    const { start, end } = periodFor(business.paidUntil, payment.months, now);
    await tx.business.update({ where: { id: business.id }, data: { paidUntil: end, reminderStage: 0 } });
    return tx.payment.update({
      where: { id: paymentId },
      data: {
        periodStart: start,
        periodEnd: end,
        ...(extra.reference ? { reference: extra.reference } : {}),
        ...(extra.providerTransactionId ? { providerTransactionId: extra.providerTransactionId } : {}),
      },
      include: { business: { select: { name: true, user: { select: { email: true } } } } },
    });
  });
  if (!approved) return false;

  await audit({
    action: "payment.approved",
    actor: reviewer,
    businessId: approved.businessId,
    target: approved.id,
    details: { method: approved.method, amountCents: approved.amountCents, until: approved.periodEnd?.toISOString() },
  });
  await notify(approved.business.user.email, `${approved.business.name}: pago confirmado`, [
    `Recibimos tu pago de ${formatUsd(approved.amountCents)} por <strong>${escapeHtml(approved.business.name)}</strong>.`,
    `Tu suscripción está activa hasta el <strong>${formatDate(approved.periodEnd!)}</strong>.`,
  ], `/business/${approved.businessId}`);
  if (approved.method === "payphone") {
    await notifyAdmins(`Pago con PayPhone: ${approved.business.name}`, [
      `${escapeHtml(approved.userEmail)} pagó ${formatUsd(approved.amountCents)} con PayPhone por <strong>${escapeHtml(approved.business.name)}</strong>.`,
      `Activo hasta el ${formatDate(approved.periodEnd!)}. Constancia en el panel de administración.`,
    ]);
  }
  return true;
}

// Emails never block a payment: a missing RESEND_API_KEY or a bounce is
// logged and the flow goes on.
export async function notify(to: string, subject: string, lines: string[], path?: string): Promise<void> {
  try {
    const link = path ? `<p><a href="${publicBaseUrl()}${path}" style="display:inline-block;background:#395C8E;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600">Abrir MarketingAI</a></p>` : "";
    await sendEmail({
      to,
      subject,
      html: `<div style="font-family:Arial,sans-serif;color:#0B1A33;line-height:1.5">${lines.map((l) => `<p>${l}</p>`).join("")}${link}<p style="color:#8293ad;font-size:12px">MarketingAI · Tu departamento de contenido y marketing</p></div>`,
    });
  } catch (err) {
    console.error("[billing] email failed:", err instanceof Error ? err.message : err);
  }
}

export async function notifyAdmins(subject: string, lines: string[]): Promise<void> {
  const admins = await prisma.user.findMany({ where: { role: "admin" }, select: { email: true } });
  for (const a of admins) await notify(a.email, subject, lines, "/admin");
}

export function formatDate(d: Date): string {
  return d.toLocaleDateString("es-EC", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Guayaquil" });
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
