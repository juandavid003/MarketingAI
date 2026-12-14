"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/dal";
import { audit } from "@/lib/audit";
import {
  approvePayment,
  escapeHtml,
  getBillingSettings,
  notify,
  recalculateBusinessPeriod,
  saveBillingSettings,
} from "@/lib/billing";
import { deleteStored } from "@/lib/storage";

export async function setClientEnabled(userId: string, enabled: boolean) {
  const admin = await requireAdmin();

  const { count } = await prisma.user.updateMany({
    where: { id: userId, role: "client" },
    data: { enabled },
  });
  if (count > 0) {
    await audit({ action: enabled ? "account.enabled" : "account.disabled", actor: admin, target: userId });
  }

  revalidatePath("/admin");
}

export async function markFeedbackRead(feedbackId: string) {
  await requireAdmin();
  await prisma.feedback.updateMany({ where: { id: feedbackId }, data: { status: "read" } });
  revalidatePath("/admin");
}

// A reported transfer the admin checked in the bank.
export async function approveTransfer(paymentId: string) {
  const admin = await requireAdmin();
  await approvePayment(paymentId, admin);
  revalidatePath("/admin");
}

export async function rejectTransfer(paymentId: string, formData: FormData) {
  const admin = await requireAdmin();
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 300) || "No encontramos la transferencia.";
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { business: { select: { name: true, user: { select: { email: true } } } } },
  });
  if (!payment || payment.status !== "pending") return;
  await prisma.payment.update({
    where: { id: paymentId },
    data: { status: "rejected", note: reason, reviewedAt: new Date(), reviewedBy: admin.email },
  });
  await audit({ action: "payment.rejected", actor: admin, businessId: payment.businessId, target: paymentId, details: { reason } });
  await notify(
    payment.business.user.email,
    `${payment.business.name}: no pudimos confirmar tu transferencia`,
    [
      `Revisamos la transferencia N.º ${escapeHtml(payment.reference ?? "")} por <strong>${escapeHtml(payment.business.name)}</strong> y no pudimos confirmarla.`,
      `Motivo: ${escapeHtml(reason)}`,
      "Puedes reportarla de nuevo o pagar con PayPhone desde la sección Suscripción.",
    ],
    `/business/${payment.businessId}/billing`
  );
  revalidatePath("/admin");
}

// Payment received outside the app (cash, another account…): records it and
// extends the business like any approved payment.
export async function registerManualPayment(businessId: string, formData: FormData) {
  const admin = await requireAdmin();
  const months = Math.min(12, Math.max(1, Number(formData.get("months")) || 1));
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: { user: { select: { id: true, email: true } } },
  });
  if (!business) return;
  const { priceCents } = await getBillingSettings();
  const payment = await prisma.payment.create({
    data: {
      businessId,
      userId: business.user.id,
      userEmail: business.user.email,
      method: "manual",
      amountCents: priceCents * months,
      months,
      note: String(formData.get("note") ?? "").trim().slice(0, 300) || null,
    },
  });
  await audit({ action: "payment.manual", actor: admin, businessId, target: payment.id, details: { months } });
  await approvePayment(payment.id, admin);
  revalidatePath("/admin");
}

// null = normal billing, "free" = courtesy, "blocked" = closed.
export async function setBillingOverride(businessId: string, override: "free" | "blocked" | null) {
  const admin = await requireAdmin();
  await prisma.business.update({ where: { id: businessId }, data: { billingOverride: override } });
  await audit({ action: "billing.override", actor: admin, businessId, details: { override } });
  revalidatePath("/admin");
}

export async function updateBillingSettings(formData: FormData) {
  const admin = await requireAdmin();
  const price = Number(String(formData.get("price") ?? "").replace(",", "."));
  if (!Number.isFinite(price) || price <= 0 || price > 10_000) return;
  const transferDetails = String(formData.get("transferDetails") ?? "").trim().slice(0, 1000);
  await saveBillingSettings({ priceCents: Math.round(price * 100), transferDetails });
  await audit({ action: "billing.settings", actor: admin, details: { priceCents: Math.round(price * 100) } });
  revalidatePath("/admin");
}

// Deletes a payment entered by mistake and recalculates the business's
// paidUntil from the payments that remain (lib/billing.ts replayPeriods).
export async function deletePayment(paymentId: string) {
  const admin = await requireAdmin();
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) return;
  await prisma.payment.delete({ where: { id: paymentId } });
  if (payment.receiptPath) await deleteStored(payment.receiptPath).catch(() => {});
  const paidUntil = await recalculateBusinessPeriod(payment.businessId);
  await audit({
    action: "payment.deleted",
    actor: admin,
    businessId: payment.businessId,
    target: paymentId,
    details: {
      method: payment.method,
      status: payment.status,
      amountCents: payment.amountCents,
      reference: payment.reference,
      paidUntil: paidUntil?.toISOString() ?? null,
    },
  });
  revalidatePath("/admin");
}
