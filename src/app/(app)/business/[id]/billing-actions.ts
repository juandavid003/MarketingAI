"use server";

import { randomUUID } from "crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/dal";
import { audit } from "@/lib/audit";
import { publicBaseUrl } from "@/lib/links";
import { saveUpload, storageKey } from "@/lib/storage";
import { getBillingSettings, notifyAdmins, formatUsd, escapeHtml, quoteItem, type Quote } from "@/lib/billing";
import { platformAiReady } from "@/lib/credits";
import { payphoneConfigured, preparePayment } from "@/lib/payphone";

const billingPath = (businessId: string) => `/business/${businessId}/billing`;
const fail = (businessId: string, message: string): never =>
  redirect(`${billingPath(businessId)}?error=${encodeURIComponent(message)}`);

// What's being bought, checked: extra credits need an active business, and
// nothing is sold while the platform's AI isn't connected (/admin).
async function quoteFor(
  { business, paid, chargeable }: { business: { id: string }; paid: boolean; chargeable: boolean },
  item: string
): Promise<Quote> {
  const quote = quoteItem(item, await getBillingSettings());
  if (!quote) return fail(business.id, "Elige el plan o un paquete de créditos.");
  if (!chargeable) return fail(business.id, "Este negocio no tiene cobro.");
  if (quote.kind === "credits" && !paid) return fail(business.id, "Activa primero tu plan; después puedes sumar créditos extra.");
  if (!(await platformAiReady())) return fail(business.id, "Estamos terminando de activar los planes. Intenta de nuevo en unas horas.");
  return quote;
}

// PayPhone: create the pending payment and send the client to PayPhone. The
// business is activated by api/payphone/callback once PayPhone confirms.
export async function startPayphonePayment(businessId: string, item: string) {
  const access = await requireBusinessAccess(businessId, "work", { allowUnpaid: true });
  if (!payphoneConfigured()) fail(businessId, "El pago con PayPhone aún no está activado. Usa transferencia.");
  const { user, business } = access;
  const quote = await quoteFor(access, item);
  const clientTransactionId = `mai${randomUUID().replace(/-/g, "")}`.slice(0, 40);

  const payment = await prisma.payment.create({
    data: {
      businessId,
      userId: user.id,
      userEmail: user.email,
      method: "payphone",
      kind: quote.kind,
      amountCents: quote.amountCents,
      creditsUsd: quote.creditsUsd,
      months: 1,
      clientTransactionId,
    },
  });

  let url: string;
  try {
    ({ url } = await preparePayment({
      amountCents: quote.amountCents,
      clientTransactionId,
      reference: `MarketingAI · ${business.name} · ${quote.label}`,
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
  await audit({ action: "payment.started", actor: user, businessId, target: payment.id, details: { kind: quote.kind, amountCents: quote.amountCents } });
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
export async function reportTransfer(businessId: string, item: string, formData: FormData) {
  const access = await requireBusinessAccess(businessId, "work", { allowUnpaid: true });
  const { user, business } = access;
  const quote = await quoteFor(access, item);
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

  const payment = await prisma.payment.create({
    data: {
      businessId,
      userId: user.id,
      userEmail: user.email,
      method: "transfer",
      kind: quote.kind,
      amountCents: quote.amountCents,
      creditsUsd: quote.creditsUsd,
      months: 1,
      reference,
      receiptPath,
      note,
    },
  });
  await audit({ action: "payment.reported", actor: user, businessId, target: payment.id, details: { reference } });
  await notifyAdmins(`Transferencia por revisar: ${business.name}`, [
    `${escapeHtml(user.email)} reportó una transferencia de ${formatUsd(quote.amountCents)} por <strong>${escapeHtml(business.name)}</strong> (${quote.label}).`,
    `Número: <strong>${escapeHtml(reference)}</strong>${receiptPath ? " · con comprobante adjunto" : ""}.`,
    "Apruébala desde el panel de administración para activarla.",
  ]);
  revalidatePath(billingPath(businessId));
  redirect(`${billingPath(businessId)}?reported=1`);
}
