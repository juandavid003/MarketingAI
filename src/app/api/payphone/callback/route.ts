import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { publicBaseUrl } from "@/lib/links";
import { approvePayment } from "@/lib/billing";
import { confirmPayment } from "@/lib/payphone";

// PayPhone sends the payer back here (?id=<transactionId>&clientTransactionId=).
// Public on purpose: nothing is trusted from the URL — the payment is only
// approved when PayPhone's own Confirm API says it was approved, for our
// clientTransactionId and for the exact amount we asked for.
function back(path: string, params: Record<string, string>) {
  // Not request.url: behind Caddy it is the container address.
  const url = new URL(path, publicBaseUrl());
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id") ?? "";
  const clientTxId = request.nextUrl.searchParams.get("clientTransactionId") ?? "";
  const payment = clientTxId
    ? await prisma.payment.findUnique({ where: { clientTransactionId: clientTxId } })
    : null;
  if (!payment || payment.method !== "payphone") return back("/start", {});
  const billing = `/business/${payment.businessId}/billing`;
  if (payment.status === "approved") return back(billing, { paid: "1" });
  if (payment.status !== "pending") return back(billing, { error: "Ese pago ya no está activo." });
  if (!/^\d+$/.test(id)) return back(billing, { canceled: "1" });

  try {
    const result = await confirmPayment(id, clientTxId);
    if (result.approved && result.amountCents === payment.amountCents && result.clientTransactionId === clientTxId) {
      await approvePayment(payment.id, null, {
        reference: result.authorizationCode,
        providerTransactionId: result.transactionId,
      });
      return back(billing, { paid: "1" });
    }
    await prisma.payment.updateMany({
      where: { id: payment.id, status: "pending" },
      data: {
        status: "canceled",
        providerTransactionId: result.transactionId,
        note: `PayPhone: ${result.status || "no aprobado"}${result.message ? ` · ${result.message}` : ""}`.slice(0, 300),
      },
    });
    return back(billing, { error: "PayPhone no aprobó el pago. No se te cobró; puedes intentar de nuevo." });
  } catch (err) {
    console.error("[payphone callback]", err);
    await prisma.payment.update({
      where: { id: payment.id },
      data: { providerTransactionId: id, note: (err instanceof Error ? err.message : "Error al confirmar").slice(0, 300) },
    });
    return back(billing, {
      error: "No pudimos confirmar el pago con PayPhone. Si se te cobró, lo verificamos y activamos tu negocio.",
    });
  }
}
