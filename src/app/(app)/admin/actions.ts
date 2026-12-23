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
  revertPayment,
  saveBillingSettings,
} from "@/lib/billing";
import { savePlatformKey } from "@/lib/credits";
import { CREDIT_USD } from "@/lib/plan";
import { parseLandingVideo } from "@/lib/landing";
import { resolveClaudeModel } from "@/lib/aiUsage";
import { checkAnthropicKey } from "@/lib/keyCheck";
import { checkHiggsfieldKey, joinHiggsfieldKey } from "@/lib/videoGen/providers/higgsfield";
import { deleteBusinessFolder, deleteStored } from "@/lib/storage";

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
      "Puedes reportarla de nuevo o pagar con PayPhone desde la sección Plan y créditos.",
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
  const { priceCents, creditsUsd } = await getBillingSettings();
  const payment = await prisma.payment.create({
    data: {
      businessId,
      userId: business.user.id,
      userEmail: business.user.email,
      method: "manual",
      amountCents: priceCents * months,
      creditsUsd,
      months,
      note: String(formData.get("note") ?? "").trim().slice(0, 300) || null,
    },
  });
  await audit({ action: "payment.manual", actor: admin, businessId, target: payment.id, details: { months } });
  await approvePayment(payment.id, admin);
  revalidatePath("/admin");
}

// Extra credits as a gift (or paid outside the app): recorded as a payment of
// US$0 so it shows in the history.
export async function giftCredits(businessId: string, formData: FormData) {
  const admin = await requireAdmin();
  const credits = Math.round(Number(formData.get("credits")));
  if (!Number.isFinite(credits) || credits <= 0 || credits > 100_000) return;
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: { user: { select: { id: true, email: true } } },
  });
  if (!business) return;
  const payment = await prisma.payment.create({
    data: {
      businessId,
      userId: business.user.id,
      userEmail: business.user.email,
      method: "manual",
      kind: "credits",
      amountCents: 0,
      creditsUsd: credits * CREDIT_USD,
      note: "Créditos de cortesía",
    },
  });
  await audit({ action: "payment.manual", actor: admin, businessId, target: payment.id, details: { credits } });
  await approvePayment(payment.id, admin);
  revalidatePath("/admin");
}

// The platform's own Claude and Higgsfield accounts, which serve every
// client. Checked with a free call before saving.
export async function savePlatformAiKey(
  provider: "claude" | "higgsfield",
  _prev: { error?: string; success?: boolean; warning?: string },
  formData: FormData
): Promise<{ error?: string; success?: boolean; warning?: string }> {
  const admin = await requireAdmin();
  const pasted = String(formData.get("key") ?? "").trim();
  let key: string | null;
  let check: { status: string; message?: string };
  if (provider === "claude") {
    key = pasted.startsWith("sk-ant-") ? pasted : null;
    if (!key) return { error: 'Las claves de Claude empiezan con "sk-ant-".' };
    check = await checkAnthropicKey(key, resolveClaudeModel(null));
  } else if (provider === "higgsfield") {
    const [first, second = ""] = pasted.includes(":") ? [pasted, ""] : pasted.split(/\s+/, 2);
    key = joinHiggsfieldKey(first ?? "", second);
    if (!key) return { error: "Pega la clave de Higgsfield como ID:secreto." };
    check = await checkHiggsfieldKey(key);
  } else {
    return { error: "Proveedor desconocido." };
  }
  if (check.status === "invalid") return { error: check.message };
  await savePlatformKey(provider, key);
  await audit({ action: "billing.settings", actor: admin, details: { platformAi: provider } });
  revalidatePath("/admin");
  return { success: true, warning: check.status === "unknown" ? check.message : undefined };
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
  const credits = Math.round(Number(formData.get("credits")));
  if (!Number.isFinite(credits) || credits <= 0 || credits > 1_000_000) return;
  const transferDetails = String(formData.get("transferDetails") ?? "").trim().slice(0, 1000);
  await saveBillingSettings({ priceCents: Math.round(price * 100), creditsUsd: credits * CREDIT_USD, transferDetails });
  await audit({ action: "billing.settings", actor: admin, details: { priceCents: Math.round(price * 100), credits } });
  revalidatePath("/admin");
}

// The explainer video on the landing page; empty takes it off.
export async function saveLandingVideo(
  _prev: { error?: string; success?: boolean },
  formData: FormData
): Promise<{ error?: string; success?: boolean }> {
  const admin = await requireAdmin();
  const value = String(formData.get("url") ?? "").trim().slice(0, 500);
  if (value && !parseLandingVideo(value)) return { error: "Pega un enlace de YouTube o un enlace https que termine en .mp4 o .webm." };
  const key = "landing_video_url";
  await prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
  await audit({ action: "billing.settings", actor: admin, details: { landingVideo: value || null } });
  revalidatePath("/admin");
  return { success: true };
}

// Deletes a payment entered by mistake and recalculates the business's
// paidUntil from the payments that remain (lib/billing.ts replayPeriods).
export async function deletePayment(paymentId: string) {
  const admin = await requireAdmin();
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) return;
  await prisma.payment.delete({ where: { id: paymentId } });
  if (payment.receiptPath) await deleteStored(payment.receiptPath).catch(() => {});
  const paidUntil = payment.status === "approved" ? await revertPayment(payment) : null;
  await audit({
    action: "payment.deleted",
    actor: admin,
    businessId: payment.businessId,
    target: paymentId,
    details: {
      method: payment.method,
      kind: payment.kind,
      status: payment.status,
      amountCents: payment.amountCents,
      reference: payment.reference,
      paidUntil: paidUntil?.toISOString() ?? null,
    },
  });
  revalidatePath("/admin");
}

// Deletes a client's account and everything anchored to it: their
// businesses (and, by cascade, every campaign, piece, video, connection,
// token, publication, lead, link, payment…), their files on disk, sessions,
// logins, memberships in other businesses and feedback. The audit log keeps
// a record of the deletion. Admin accounts can't be deleted here.
export async function deleteClientAccount(userId: string) {
  const admin = await requireAdmin();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, role: true, businesses: { select: { id: true, name: true } } },
  });
  if (!user || user.role !== "client") return;

  await prisma.$transaction([
    prisma.feedback.deleteMany({ where: { userId } }),
    prisma.business.deleteMany({ where: { userId } }),
    prisma.user.delete({ where: { id: userId } }),
  ]);
  for (const b of user.businesses) {
    await deleteBusinessFolder(b.id).catch((err) => console.error("[deleteClientAccount] files", b.id, err));
  }
  await audit({
    action: "account.deleted",
    actor: admin,
    target: userId,
    details: { email: user.email, businesses: user.businesses.map((b) => b.name) },
  });
  revalidatePath("/admin");
}
