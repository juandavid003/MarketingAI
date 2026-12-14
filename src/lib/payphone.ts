import "server-only";

// PayPhone "Botón de pagos" (web, API Prepare + Confirm):
//   1. POST /api/button/Prepare → payWithCard / payWithPayPhone URLs
//   2. the client pays on PayPhone's page, which sends them back to
//      responseUrl?id=<transactionId>&clientTransactionId=<ours>
//   3. POST /api/button/V2/Confirm (id, clientTxId) → statusCode 3 = approved.
//      PayPhone reverses payments not confirmed within 5 minutes, so the
//      callback (api/payphone/callback) confirms right away.
// https://docs.payphone.app/
//
// Needs PAYPHONE_TOKEN (the app's token from PayPhone Developer) and,
// optionally, PAYPHONE_STORE_ID. Amounts are in cents.

const API = process.env.PAYPHONE_API_URL ?? "https://pay.payphonetodoesposible.com/api";

export function payphoneConfigured(): boolean {
  return Boolean(process.env.PAYPHONE_TOKEN);
}

async function call<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.PAYPHONE_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = json?.message || json?.errors?.[0]?.message || json?.errorCode || `HTTP ${res.status}`;
    throw new Error(`PayPhone: ${message}`);
  }
  return json as T;
}

export async function preparePayment(input: {
  amountCents: number;
  clientTransactionId: string; // ≤ 50 chars, unique
  reference: string; // shown to the payer
  responseUrl: string;
  cancellationUrl: string;
  email?: string;
}): Promise<{ paymentId: string; url: string }> {
  const r = await call<{ paymentId?: string; payWithCard?: string; payWithPayPhone?: string }>("/button/Prepare", {
    amount: input.amountCents,
    amountWithoutTax: input.amountCents,
    amountWithTax: 0,
    tax: 0,
    service: 0,
    tip: 0,
    currency: "USD",
    clientTransactionId: input.clientTransactionId,
    reference: input.reference.slice(0, 100),
    responseUrl: input.responseUrl,
    cancellationUrl: input.cancellationUrl,
    ...(process.env.PAYPHONE_STORE_ID ? { storeId: process.env.PAYPHONE_STORE_ID } : {}),
    ...(input.email ? { email: input.email } : {}),
  });
  const url = r.payWithCard ?? r.payWithPayPhone;
  if (!url) throw new Error("PayPhone no devolvió el enlace de pago.");
  return { paymentId: String(r.paymentId ?? ""), url };
}

export type PayphoneConfirmation = {
  approved: boolean;
  statusCode: number;
  status: string;
  amountCents: number;
  clientTransactionId: string;
  transactionId: string;
  authorizationCode: string | null;
  message: string | null;
};

export async function confirmPayment(id: string, clientTxId: string): Promise<PayphoneConfirmation> {
  const r = await call<{
    statusCode?: number;
    transactionStatus?: string;
    amount?: number;
    clientTransactionId?: string;
    transactionId?: number | string;
    authorizationCode?: string;
    message?: string;
  }>("/button/V2/Confirm", { id: Number(id), clientTxId });
  return {
    approved: r.statusCode === 3 || r.transactionStatus === "Approved",
    statusCode: r.statusCode ?? 0,
    status: r.transactionStatus ?? "",
    amountCents: Number(r.amount ?? 0),
    clientTransactionId: String(r.clientTransactionId ?? ""),
    transactionId: String(r.transactionId ?? id),
    authorizationCode: r.authorizationCode ?? null,
    message: r.message ?? null,
  };
}
