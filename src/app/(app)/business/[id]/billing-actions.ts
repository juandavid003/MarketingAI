"use server";

import { randomUUID } from "crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/dal";
import { audit } from "@/lib/audit";
import { publicBaseUrl } from "@/lib/links";
import { saveUpload, storageKey } from "@/lib/storage";
import { getBillingSettings, notifyAdmins, formatUsd, escapeHtml } from "@/lib/billing";
import { payphoneConfigured, preparePayment } from "@/lib/payphone";

const billingPath = (businessId: string) => `/business/${businessId}/billing`;
const fail = (businessId: string, message: string): never =>
  redirect(`${billingPath(businessId)}?error=${encodeURIComponent(message)}`);

// PayPhone: create the pending payment and send the client to PayPhone. The
// business is activated by api/payphone/callback once PayPhone confirms.
export async function startPayphonePayment(businessId: string) {
  const { user, business } = await requireBusinessAccess(businessId, "work", { allowUnpaid: true });
  if (!payphoneConfigured()) fail(businessId, "El pago con PayPhone aún no está activado. Usa transferencia.");
  const { priceCents } = await getBillingSettings();
  const clientTransactionId = `mai${randomUUID().replace(/-/g, "")}`.slice(0, 40);

  const payment = await prisma.payment.create({
    data: {
      businessId,
      userId: user.id,
      userEmail: user.email,
      method: "payphone",
      amountCents: priceCents,
      months: 1,
      clientTransactionId,
    },
  });

  let url: string;
  try {
    ({ url } = await preparePayment({
      amountCents: priceCents,
      clientTransactionId,
      reference: `MarketingAI · ${business.name} · 1 mes`,
      responseUrl: `${publicBaseUrl()}/api/payphone/callback`,
      cancellationUrl: `${publicBaseUrl()}${billingPath(businessId)}?canceled=1`,
      email: user.email,
    }));
  } catch (err) {
    await prisma.payment.update({
      where: { id: payment.id },
      data: { status: "canceled", note: err instanceof Error ? err.message.slice(0, 300) : "Error de PayPhone" },
    });
    return fail(businessId, "No pudimos abrir PayPhone. Intenta de nuevo o usa transferencia.");
  }
  await audit({ action: "payment.started", actor: user, businessId, target: payment.id, details: { amountCents: priceCents } });
  redirect(url);
}

const RECEIPT_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

// Transfer: the client reports it (number + optional receipt) and the admin
// approves it from /admin.
export async function reportTransfer(businessId: string, formData: FormData) {
  const { user, business } = await requireBusinessAccess(businessId, "work", { allowUnpaid: true });
  const reference = String(formData.get("reference") ?? "").trim().slice(0, 120);
  const note = String(formData.get("note") ?? "").trim().slice(0, 500) || null;
  const receipt = formData.get("receipt");
  if (!reference) fail(businessId, "Escribe el número de la transferencia.");

  const pending = await prisma.payment.findFirst({ where: { businessId, method: "transfer", status: "pending" } });
  if (pending) fail(businessId, "Ya tienes una transferencia en revisión para este negocio.");

  let receiptPath: string | null = null;
  if (receipt instanceof File && receipt.size > 0) {
    const ext = RECEIPT_TYPES[receipt.type];
    if (!ext) fail(businessId, "El comprobante debe ser una imagen (JPG, PNG) o un PDF.");
    if (receipt.size > 8 * 1024 * 1024) fail(businessId, "El comprobante no puede pesar más de 8 MB.");
    receiptPath = storageKey(businessId, "billing", `${randomUUID()}.${ext}`);
    await saveUpload(receiptPath, receipt);
  }

  const { priceCents } = await getBillingSettings();
  const payment = await prisma.payment.create({
    data: {
      businessId,
      userId: user.id,
      userEmail: user.email,
      method: "transfer",
      amountCents: priceCents,
      months: 1,
      reference,
      receiptPath,
      note,
    },
  });
  await audit({ action: "payment.reported", actor: user, businessId, target: payment.id, details: { reference } });
  await notifyAdmins(`Transferencia por revisar: ${business.name}`, [
    `${escapeHtml(user.email)} reportó una transferencia de ${formatUsd(priceCents)} por <strong>${escapeHtml(business.name)}</strong>.`,
    `Número: <strong>${escapeHtml(reference)}</strong>${receiptPath ? " · con comprobante adjunto" : ""}.`,
    "Apruébala desde el panel de administración para activar el negocio.",
  ]);
  revalidatePath(billingPath(businessId));
  redirect(`${billingPath(businessId)}?reported=1`);
}
