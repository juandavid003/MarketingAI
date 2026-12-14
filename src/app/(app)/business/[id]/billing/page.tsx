import Link from "next/link";
import { CreditCard, Landmark, ReceiptText, CheckCircle2 } from "lucide-react";
import { requireBusinessAccess } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { FormField, Input, Textarea } from "@/components/ui/Field";
import { formatDate, formatUsd, getBillingSettings, subscriptionStatus } from "@/lib/billing";
import { payphoneConfigured } from "@/lib/payphone";
import { reportTransfer, startPayphonePayment } from "../billing-actions";

const METHOD_LABEL: Record<string, string> = { payphone: "PayPhone", transfer: "Transferencia", manual: "Registrado por MarketingAI" };
const STATUS: Record<string, { label: string; tone: "success" | "warning" | "danger" | "neutral" }> = {
  approved: { label: "Aprobado", tone: "success" },
  pending: { label: "En revisión", tone: "warning" },
  rejected: { label: "Rechazado", tone: "danger" },
  canceled: { label: "No completado", tone: "neutral" },
};

// The business's subscription: status, pay with PayPhone (activates on the
// spot) or report a bank transfer (the admin approves it), and its payments.
// Reachable while unpaid — it's where requireBusinessAccess sends people.
export default async function BillingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const { business, role } = await requireBusinessAccess(id, "work", { allowUnpaid: true });
  const isOwner = role === "owner";

  const [owner, settings, payments] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: business.userId }, select: { role: true } }),
    getBillingSettings(),
    prisma.payment.findMany({
      // Hide PayPhone checkouts that were opened and abandoned.
      where: { businessId: id, NOT: { method: "payphone", status: { in: ["pending", "canceled"] }, providerTransactionId: null } },
      orderBy: { createdAt: "desc" },
      take: 24,
    }),
  ]);
  const status = subscriptionStatus(business, owner.role);
  const pendingTransfer = payments.find((p) => p.method === "transfer" && p.status === "pending");
  const price = formatUsd(settings.priceCents);
  const chargeable = status.kind === "active" || status.kind === "expired" || status.kind === "never";

  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <PageHeader
        eyebrow={business.name}
        title="Suscripción"
        description={`AI Content Growth: ${price} al mes por negocio. Cada negocio se paga por separado; la IA se cobra aparte, según consumo, en tus propias claves.`}
      />

      <div className="space-y-3">
        {query.paid && (
          <Notice tone="success">¡Pago confirmado! Tu negocio ya está activo. Te enviamos la constancia por correo.</Notice>
        )}
        {query.reported && (
          <Notice tone="success">
            Recibimos el reporte de tu transferencia. En cuanto la confirmemos, el negocio se activa y te avisamos por correo.
          </Notice>
        )}
        {query.canceled && <Notice tone="warning">Cancelaste el pago. No se te cobró nada.</Notice>}
        {query.error && <Notice tone="danger">{query.error}</Notice>}
      </div>

      <Card className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-muted">Estado</p>
          <p className="mt-1 text-lg font-semibold">
            {status.kind === "active" && <>Activa hasta el {formatDate(status.until)}</>}
            {status.kind === "expired" && <>Venció el {formatDate(status.since)}</>}
            {status.kind === "never" && <>Pendiente del primer pago</>}
            {status.kind === "free" && <>Cortesía de MarketingAI</>}
            {status.kind === "demo" && <>Negocio de demostración</>}
            {status.kind === "owner_admin" && <>Negocio de la plataforma (sin cobro)</>}
            {status.kind === "blocked" && <>Suspendida por MarketingAI</>}
          </p>
          {status.kind === "active" && status.daysLeft <= 5 && (
            <p className="mt-1 text-sm text-amber-700 dark:text-amber-300">
              Quedan {status.daysLeft} {status.daysLeft === 1 ? "día" : "días"}. Renueva para no interrumpir tus publicaciones.
            </p>
          )}
          {(status.kind === "expired" || status.kind === "never") && (
            <p className="mt-1 text-sm text-muted">
              Mientras no esté pagada, el negocio queda en pausa: no se puede usar y sus publicaciones programadas esperan.
            </p>
          )}
          {status.kind === "blocked" && (
            <p className="mt-1 text-sm text-muted">Escríbenos para reactivarla.</p>
          )}
        </div>
        <Badge
          tone={
            status.kind === "active" || status.kind === "free" || status.kind === "owner_admin" || status.kind === "demo"
              ? "success"
              : status.kind === "blocked"
                ? "danger"
                : "warning"
          }
        >
          {status.kind === "active" || status.kind === "free" || status.kind === "owner_admin" || status.kind === "demo"
            ? "Activa"
            : status.kind === "blocked"
              ? "Suspendida"
              : "Sin pagar"}
        </Badge>
      </Card>

      {chargeable && !isOwner && (
        <Notice tone="warning" className="mt-6">
          El pago lo hace el dueño del negocio. Avísale si la suscripción está por vencer.
        </Notice>
      )}

      {chargeable && isOwner && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">
            {status.kind === "active" ? "Renovar un mes más" : `Pagar ${price} y activar`}
          </h2>
          {status.kind === "active" && (
            <p className="mt-1 text-sm text-muted">Si pagas antes, el mes nuevo empieza cuando termine el actual: no pierdes días.</p>
          )}
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <Card className="flex flex-col">
              <div className="flex items-center gap-2 font-semibold">
                <CreditCard className="size-5 text-brand" /> Tarjeta o PayPhone
              </div>
              <p className="mt-2 flex-1 text-sm text-muted">
                Pagas {price} con tarjeta de crédito/débito o con la app PayPhone. El negocio se activa al instante.
              </p>
              {payphoneConfigured() ? (
                <form action={startPayphonePayment.bind(null, id)} className="mt-4">
                  <Button type="submit" className="w-full">
                    Pagar {price} con PayPhone
                  </Button>
                </form>
              ) : (
                <p className="mt-4 rounded-lg bg-surface-2 px-3 py-2 text-sm text-muted">
                  Muy pronto. Por ahora paga por transferencia.
                </p>
              )}
            </Card>

            <Card className="flex flex-col">
              <div className="flex items-center gap-2 font-semibold">
                <Landmark className="size-5 text-brand" /> Transferencia bancaria
              </div>
              {settings.transferDetails ? (
                <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-surface-2 px-3 py-2 font-sans text-sm">
                  {settings.transferDetails}
                </pre>
              ) : (
                <p className="mt-2 text-sm text-muted">Escríbenos y te enviamos los datos de la cuenta.</p>
              )}
              <p className="mt-2 text-sm text-muted">
                Transfiere {price} y repórtalo aquí. Lo activamos en cuanto confirmemos el depósito.
              </p>
              {pendingTransfer ? (
                <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                  Tu transferencia N.º {pendingTransfer.reference} está en revisión.
                </p>
              ) : (
                <form action={reportTransfer.bind(null, id)} className="mt-4 space-y-3">
                  <FormField label="Número de la transferencia" htmlFor="reference">
                    <Input id="reference" name="reference" required maxLength={120} placeholder="Ej. 123456789" />
                  </FormField>
                  <FormField label="Comprobante (opcional)" htmlFor="receipt" hint="Foto o PDF, hasta 8 MB.">
                    <Input id="receipt" name="receipt" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" />
                  </FormField>
                  <FormField label="Nota (opcional)" htmlFor="note">
                    <Textarea id="note" name="note" rows={2} maxLength={500} />
                  </FormField>
                  <Button type="submit" variant="secondary" className="w-full">
                    Ya transferí, reportar pago
                  </Button>
                </form>
              )}
            </Card>
          </div>
        </section>
      )}

      <section className="mt-10">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <ReceiptText className="size-5" /> Historial de pagos
        </h2>
        {payments.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Todavía no hay pagos de este negocio.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-surface">
            {payments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                <div>
                  <p className="font-medium">
                    {formatUsd(p.amountCents)} · {METHOD_LABEL[p.method] ?? p.method}
                    {p.reference && <span className="text-muted"> · N.º {p.reference}</span>}
                  </p>
                  <p className="text-xs text-muted">
                    {formatDate(p.createdAt)}
                    {p.status === "approved" && p.periodStart && p.periodEnd && (
                      <> · cubre del {formatDate(p.periodStart)} al {formatDate(p.periodEnd)}</>
                    )}
                    {p.status === "rejected" && p.note && <> · {p.note}</>}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {p.receiptPath && isOwner && (
                    <Link href={`/api/payments/${p.id}/receipt`} target="_blank" className="text-xs text-brand hover:underline">
                      Comprobante
                    </Link>
                  )}
                  <Badge tone={STATUS[p.status]?.tone ?? "neutral"}>
                    {p.status === "approved" && <CheckCircle2 className="size-3.5" />}
                    {STATUS[p.status]?.label ?? p.status}
                  </Badge>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
