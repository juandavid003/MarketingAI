import Link from "next/link";
import { requireAdmin } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { FormField, Input, Select, Textarea } from "@/components/ui/Field";
import { Users, MessageSquare, ShieldCheck, Landmark, ReceiptText, Settings2, Sparkles, Video } from "lucide-react";
import { AUDIT_LABEL } from "@/lib/audit";
import { LocalTime } from "@/components/LocalTime";
import { formatDate, formatUsd, getBillingSettings, subscriptionStatus, type SubscriptionStatus } from "@/lib/billing";
import { paymentLabel } from "@/lib/billing";
import { payphoneConfigured } from "@/lib/payphone";
import { platformKeys } from "@/lib/credits";
import { CREDIT_PACKS, PAYPHONE_FEE, creditsLeft, formatCredits, netUsd, planReels, rollCycle, toCredits } from "@/lib/plan";
import { Notice } from "@/components/ui/Notice";
import { LandingVideoForm } from "./LandingVideoForm";
import { KeyConnect } from "../business/[id]/settings/KeyConnect";
import {
  setClientEnabled,
  deleteClientAccount,
  markFeedbackRead,
  approveTransfer,
  rejectTransfer,
  registerManualPayment,
  giftCredits,
  savePlatformAiKey,
  setBillingOverride,
  updateBillingSettings,
  deletePayment,
} from "./actions";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { ConfirmDialog } from "@/components/ConfirmDialog";

const METHOD_LABEL: Record<string, string> = { payphone: "PayPhone", transfer: "Transferencia", manual: "Manual" };

function statusBadge(status: SubscriptionStatus) {
  switch (status.kind) {
    case "active":
      return <Badge tone={status.daysLeft <= 5 ? "warning" : "success"}>Pagado hasta {formatDate(status.until)}</Badge>;
    case "expired":
      return <Badge tone="danger">Vencido desde {formatDate(status.since)}</Badge>;
    case "never":
      return <Badge tone="warning">Sin pagar</Badge>;
    case "free":
      return <Badge tone="brand">Cortesía</Badge>;
    case "blocked":
      return <Badge tone="danger">Bloqueado</Badge>;
    case "demo":
      return <Badge tone="neutral">Demo</Badge>;
    case "owner_admin":
      return <Badge tone="neutral">Tuyo · sin cobro</Badge>;
  }
}

function firstOfMonth(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

export default async function AdminPage() {
  await requireAdmin();

  const [users, pendingTransfers, payments, settings, feedback, events, keys, landingVideo, aiCost] = await Promise.all([
    prisma.user.findMany({
      where: { OR: [{ role: "client" }, { businesses: { some: {} } }] },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        enabled: true,
        createdAt: true,
        businesses: {
          select: {
            id: true,
            name: true,
            paidUntil: true,
            billingOverride: true,
            isDemo: true,
            planCreditsUsd: true,
            extraCreditsUsd: true,
            creditsPeriodEnd: true,
          },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.payment.findMany({
      where: { method: "transfer", status: "pending" },
      include: { business: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.payment.findMany({
      where: { status: { in: ["approved", "rejected"] } },
      include: { business: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    getBillingSettings(),
    prisma.feedback.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.auditEvent.findMany({ orderBy: { createdAt: "desc" }, take: 40 }),
    platformKeys(),
    prisma.appSetting.findUnique({ where: { key: "landing_video_url" } }),
    // What the clients' AI cost us this month.
    prisma.aiUsageEvent.aggregate({
      where: { fundedBy: "credits", createdAt: { gte: firstOfMonth() } },
      _sum: { costUsd: true },
    }),
  ]);
  const KIND_LABEL: Record<string, string> = { idea: "Idea", problem: "Problema", praise: "Le gustó" };

  const now = new Date();
  const rows = users.map((u) => ({
    ...u,
    businesses: u.businesses.map((b) => ({
      ...b,
      status: subscriptionStatus(b, u.role, now),
      creditsUsd: Math.max(0, creditsLeft(rollCycle(b, settings.creditsUsd, now), now)),
    })),
  }));
  const clients = rows.filter((u) => u.role === "client");
  const ownBusinesses = rows.filter((u) => u.role === "admin").flatMap((u) => u.businesses);
  const clientBusinesses = clients.flatMap((c) => c.businesses);
  const activePaid = clientBusinesses.filter((b) => b.status.kind === "active").length;
  const unpaid = clientBusinesses.filter((b) => b.status.kind === "expired" || b.status.kind === "never").length;
  const monthStart = firstOfMonth();
  const collected = payments
    .filter((p) => p.status === "approved" && p.createdAt >= monthStart)
    .reduce((sum, p) => sum + p.amountCents, 0);

  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <PageHeader
        title="Clientes y pagos"
        description={`Cada negocio paga ${formatUsd(settings.priceCents)} al mes con ${formatUsd(Math.round(settings.creditsUsd * 100))} de IA incluida. PayPhone activa el negocio solo; las transferencias las apruebas tú aquí.`}
      />

      {(!keys.claude || !keys.higgsfield) && (
        <Notice tone="danger" className="mb-6">
          Faltan tus claves de {[!keys.claude && "Claude", !keys.higgsfield && "Higgsfield"].filter(Boolean).join(" y ")}. Los
          pagos están pausados hasta que las conectes abajo, en “IA de la plataforma”.
        </Notice>
      )}

      <div className="grid gap-3 sm:grid-cols-5">
        {[
          { label: "Clientes", value: String(clients.length) },
          { label: "Negocios al día", value: String(activePaid) },
          { label: "Negocios sin pagar", value: String(unpaid) },
          { label: "Cobrado este mes", value: formatUsd(collected) },
          { label: "Costo de IA del mes", value: formatUsd(Math.round((aiCost._sum.costUsd ?? 0) * 100)) },
        ].map((k) => (
          <Card key={k.label} className="p-4">
            <p className="text-xs text-muted">{k.label}</p>
            <p className="mt-1 text-2xl font-semibold">{k.value}</p>
          </Card>
        ))}
      </div>

      <h2 className="mt-10 flex items-center gap-2 text-lg font-semibold">
        <Landmark className="size-5" /> Transferencias por revisar
        {pendingTransfers.length > 0 && <Badge tone="warning">{pendingTransfers.length}</Badge>}
      </h2>
      {pendingTransfers.length === 0 ? (
        <p className="mt-2 text-sm text-muted">No hay transferencias pendientes.</p>
      ) : (
        <div className="mt-3 space-y-3">
          {pendingTransfers.map((p) => (
            <Card key={p.id} className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="text-sm">
                  <p className="font-semibold">
                    {p.business.name} · {paymentLabel(p)} · {formatUsd(p.amountCents)}
                  </p>
                  <p className="text-muted">
                    {p.userEmail} · N.º <strong className="text-foreground">{p.reference}</strong> ·{" "}
                    <LocalTime iso={p.createdAt.toISOString()} />
                  </p>
                  {p.note && <p className="mt-1 text-muted">“{p.note}”</p>}
                  {p.receiptPath && (
                    <Link href={`/api/payments/${p.id}/receipt`} target="_blank" className="mt-1 inline-block text-brand hover:underline">
                      Ver comprobante
                    </Link>
                  )}
                </div>
                <form action={approveTransfer.bind(null, p.id)}>
                  <Button type="submit" size="sm">Aprobar</Button>
                </form>
              </div>
              <form action={rejectTransfer.bind(null, p.id)} className="flex flex-wrap gap-2">
                <Input name="reason" placeholder="Motivo del rechazo (se le envía al cliente)" className="h-8 min-w-0 flex-1" />
                <Button type="submit" size="sm" variant="destructive">Rechazar</Button>
              </form>
            </Card>
          ))}
        </div>
      )}

      <h2 className="mt-10 flex items-center gap-2 text-lg font-semibold">
        <Users className="size-5" /> Clientes registrados
      </h2>
      {clients.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Todavía no hay clientes"
          description="Cuando alguien se registre desde /signup, va a aparecer aquí con sus negocios."
        />
      ) : (
        <div className="mt-3 space-y-3">
          {clients.map((client) => (
            <Card key={client.id} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium">{client.name}</p>
                    {!client.enabled && <Badge tone="danger">Cuenta deshabilitada</Badge>}
                  </div>
                  <p className="mt-0.5 truncate text-sm text-muted">
                    {client.email} · desde {formatDate(client.createdAt)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {!client.enabled && (
                    <form action={setClientEnabled.bind(null, client.id, true)}>
                      <Button type="submit" size="sm">
                        Habilitar cuenta
                      </Button>
                    </form>
                  )}
                  <ConfirmDialog
                    action={deleteClientAccount.bind(null, client.id)}
                    trigger="Eliminar cuenta"
                    triggerClassName="inline-flex h-8 items-center rounded-lg border border-red-200 bg-surface px-3 text-[13px] font-semibold text-red-700 shadow-xs hover:bg-red-50 dark:border-red-900/70 dark:text-red-400 dark:hover:bg-red-950/50"
                    title={`¿Eliminar la cuenta de ${client.name}?`}
                    description={
                      <>
                        Se borra por completo la cuenta <strong className="text-foreground">{client.email}</strong> y
                        todo lo que tiene anclado. El cliente ya no podrá entrar y, si quiere volver, tendrá que
                        registrarse de nuevo desde cero.
                      </>
                    }
                    items={[
                      client.businesses.length === 0
                        ? "Su usuario y acceso (todavía no creó negocios)"
                        : `${client.businesses.length === 1 ? "Su negocio" : `Sus ${client.businesses.length} negocios`}: ${client.businesses.map((b) => b.name).join(", ")}`,
                      "Perfiles, planes, campañas, piezas, guiones, videos y archivos subidos",
                      "Redes conectadas (Facebook, Instagram, TikTok, YouTube), publicaciones programadas y claves de IA",
                      "Enlaces, leads, resultados, encargados invitados y el historial de pagos",
                    ]}
                    confirmLabel="Sí, eliminar todo"
                  />
                </div>
              </div>
              {client.businesses.length === 0 ? (
                <p className="text-xs text-faint">Todavía no creó ningún negocio.</p>
              ) : (
                <ul className="divide-y divide-border rounded-lg border border-border">
                  {client.businesses.map((b) => (
                    <BusinessRow key={b.id} business={b} />
                  ))}
                </ul>
              )}
            </Card>
          ))}
        </div>
      )}

      {ownBusinesses.length > 0 && (
        <p className="mt-3 text-xs text-faint">
          Tus negocios ({ownBusinesses.map((b) => b.name).join(", ")}) no se cobran: son de la plataforma.
        </p>
      )}

      <h2 className="mt-10 flex items-center gap-2 text-lg font-semibold">
        <ReceiptText className="size-5" /> Constancia de pagos
      </h2>
      {payments.length === 0 ? (
        <p className="mt-2 text-sm text-muted">Todavía no hay pagos registrados.</p>
      ) : (
        <div className="mt-3 overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border text-xs text-muted">
              <tr>
                <th className="px-3 py-2 font-medium">Fecha</th>
                <th className="px-3 py-2 font-medium">Negocio</th>
                <th className="px-3 py-2 font-medium">Cliente</th>
                <th className="px-3 py-2 font-medium">Concepto</th>
                <th className="px-3 py-2 font-medium">Método</th>
                <th className="px-3 py-2 font-medium">Monto</th>
                <th className="px-3 py-2 font-medium">Cubre hasta</th>
                <th className="px-3 py-2 font-medium">Estado</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="whitespace-nowrap px-3 py-2"><LocalTime iso={p.createdAt.toISOString()} /></td>
                  <td className="px-3 py-2">{p.business.name}</td>
                  <td className="px-3 py-2 text-muted">{p.userEmail}</td>
                  <td className="px-3 py-2">{paymentLabel(p)}</td>
                  <td className="px-3 py-2">
                    {METHOD_LABEL[p.method] ?? p.method}
                    {p.reference && <span className="block text-xs text-faint">N.º {p.reference}</span>}
                    {p.receiptPath && (
                      <Link href={`/api/payments/${p.id}/receipt`} target="_blank" className="block text-xs text-brand hover:underline">
                        comprobante
                      </Link>
                    )}
                  </td>
                  <td className="px-3 py-2">{formatUsd(p.amountCents)}</td>
                  <td className="whitespace-nowrap px-3 py-2">{p.periodEnd ? formatDate(p.periodEnd) : "—"}</td>
                  <td className="px-3 py-2">
                    <Badge tone={p.status === "approved" ? "success" : "danger"}>
                      {p.status === "approved" ? "Aprobado" : "Rechazado"}
                    </Badge>
                    {p.reviewedBy && <span className="block text-xs text-faint">por {p.reviewedBy}</span>}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <form action={deletePayment.bind(null, p.id)}>
                      <ConfirmSubmit
                        message={`¿Borrar este pago de ${formatUsd(p.amountCents)} de ${p.business.name}? ${p.kind === "credits" ? "Se descuentan esos créditos de su saldo." : "El vencimiento del negocio se recalcula con los pagos que quedan."}${p.method === "payphone" ? " Esto no devuelve el dinero en PayPhone." : ""}`}
                        className="text-xs text-red-600 hover:underline dark:text-red-400"
                      >
                        Borrar
                      </ConfirmSubmit>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="mt-10 flex items-center gap-2 text-lg font-semibold">
        <Settings2 className="size-5" /> Cobro
      </h2>
      <Card className="mt-3">
        <form action={updateBillingSettings} className="space-y-4">
          <FormField label="Precio mensual por negocio (USD)" htmlFor="price" hint="Se aplica a los pagos nuevos.">
            <Input id="price" name="price" type="number" min="1" step="0.01" defaultValue={(settings.priceCents / 100).toString()} className="max-w-40" />
          </FormField>
          <FormField
            label="Créditos de IA incluidos al mes"
            htmlFor="credits"
            hint={`1 crédito = US$0,01 de IA. Lo guardado equivale a ${formatUsd(Math.round(settings.creditsUsd * 100))}: unos ${planReels(settings.creditsUsd)} videos de 30 s, y si el cliente los gasta todos te quedan US$${netUsd(settings.priceCents, settings.creditsUsd).toFixed(2)} después de PayPhone.`}
          >
            <Input id="credits" name="credits" type="number" min="1" step="1" defaultValue={toCredits(settings.creditsUsd)} className="max-w-40" />
          </FormField>
          <p className="text-xs text-muted">
            Recargas (te queda, ya sin la comisión de PayPhone de {(PAYPHONE_FEE * 100).toFixed(2)}% y con todo gastado):{" "}
            {CREDIT_PACKS.map((p) => `${formatUsd(p.priceCents)} → ${formatUsd(Math.round(p.creditsUsd * 100))} de IA, ${formatCredits(p.creditsUsd)} créditos (te quedan US$${netUsd(p.priceCents, p.creditsUsd).toFixed(2)})`).join(" · ")}
          </p>
          <FormField
            label="Datos para transferencia"
            htmlFor="transferDetails"
            hint="Los ven tus clientes en la página de pago: banco, tipo y número de cuenta, titular, cédula/RUC, correo."
          >
            <Textarea
              id="transferDetails"
              name="transferDetails"
              rows={5}
              defaultValue={settings.transferDetails}
              placeholder={"Banco Pichincha\nCuenta de ahorros N.º 0000000000\nTitular: ...\nC.I.: ..."}
            />
          </FormField>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted">
              PayPhone: {payphoneConfigured() ? "activo, los pagos se aprueban solos." : "falta configurar el token (PAYPHONE_TOKEN)."}
            </p>
            <Button type="submit">Guardar</Button>
          </div>
        </form>
      </Card>

      <h2 className="mt-10 flex items-center gap-2 text-lg font-semibold">
        <Video className="size-5" /> Video de la página de inicio
      </h2>
      <Card className="mt-3">
        <LandingVideoForm value={landingVideo?.value ?? ""} />
      </Card>

      <h2 className="mt-10 flex items-center gap-2 text-lg font-semibold">
        <Sparkles className="size-5" /> IA de la plataforma
      </h2>
      <p className="mt-1 text-sm text-muted">
        Con estas dos cuentas trabajan todos tus clientes. Mantenlas con saldo (o con recarga automática): si se acaba, la IA se
        detiene para todos.
      </p>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <Card>
          <p className="mb-3 font-semibold">Claude</p>
          <KeyConnect
            saveAction={savePlatformAiKey.bind(null, "claude")}
            connected={keys.claude != null}
            suffix={keys.claude}
            placeholder="sk-ant-..."
            getKeyUrl="https://console.anthropic.com/settings/keys"
            getKeyLabel="console.anthropic.com"
            hint="Cópiala y pégala aquí. Empieza con sk-ant-."
            note="Se guarda cifrada y nunca se vuelve a mostrar. Los clientes no la ven."
          />
        </Card>
        <Card>
          <p className="mb-3 font-semibold">Higgsfield</p>
          <KeyConnect
            saveAction={savePlatformAiKey.bind(null, "higgsfield")}
            connected={keys.higgsfield != null}
            suffix={keys.higgsfield}
            placeholder="KEY_ID:KEY_SECRET"
            getKeyUrl="https://console.higgsfield.ai"
            getKeyLabel="la consola de Higgsfield"
            hint="Pega el ID y el secreto juntos (ID:secreto)."
            note="Se guarda cifrada y nunca se vuelve a mostrar. Los clientes no la ven."
          />
        </Card>
      </div>

      <h2 className="mt-12 flex items-center gap-2 text-lg font-semibold">
        <MessageSquare className="size-5" /> Comentarios de los clientes
      </h2>
      {feedback.length === 0 ? (
        <p className="mt-2 text-sm text-muted">Todavía no hay comentarios.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {feedback.map((f) => (
            <Card key={f.id} className="p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <Badge tone={f.kind === "problem" ? "danger" : f.kind === "praise" ? "success" : "brand"}>
                    {KIND_LABEL[f.kind] ?? f.kind}
                  </Badge>
                  {f.status === "new" && <Badge tone="warning">Nuevo</Badge>}
                  <span className="text-muted">{f.userEmail}</span>
                </span>
                <span className="text-xs text-faint">
                  <LocalTime iso={f.createdAt.toISOString()} />
                </span>
              </div>
              <p className="mt-2 whitespace-pre-wrap">{f.message}</p>
              <div className="mt-1 flex items-center justify-between gap-2 text-xs text-faint">
                <span>{f.path}</span>
                {f.status === "new" && (
                  <form action={markFeedbackRead.bind(null, f.id)}>
                    <button type="submit" className="text-brand hover:underline">
                      Marcar como leído
                    </button>
                  </form>
                )}
              </div>
            </Card>
          ))}
        </ul>
      )}

      <h2 className="mt-12 flex items-center gap-2 text-lg font-semibold">
        <ShieldCheck className="size-5" /> Actividad de pagos
      </h2>
      {events.length === 0 ? (
        <p className="mt-2 text-sm text-muted">Sin actividad registrada todavía.</p>
      ) : (
        <ul className="mt-3 divide-y divide-border text-sm">
          {events.map((e) => (
            <li key={e.id} className="flex flex-wrap justify-between gap-2 py-2">
              <span>
                {AUDIT_LABEL[e.action] ?? e.action}
                <span className="text-muted"> · {e.actorEmail ?? "sistema"}</span>
              </span>
              <span className="text-xs text-faint">
                <LocalTime iso={e.createdAt.toISOString()} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

function BusinessRow({
  business,
}: {
  business: { id: string; name: string; billingOverride: string | null; status: SubscriptionStatus; creditsUsd: number };
}) {
  const { status } = business;
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{business.name}</span>
        {statusBadge(status)}
        <span className="text-xs text-muted tabular-nums">{formatUsd(Math.round(business.creditsUsd * 100))} de IA ({formatCredits(business.creditsUsd)} créditos)</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {status.kind !== "demo" && (
          <form action={registerManualPayment.bind(null, business.id)} className="flex items-center gap-1.5">
            <Select name="months" defaultValue="1" className="h-8 w-auto py-0 text-xs" aria-label="Meses">
              {[1, 2, 3, 6, 12].map((m) => (
                <option key={m} value={m}>
                  {m} {m === 1 ? "mes" : "meses"}
                </option>
              ))}
            </Select>
            <Button type="submit" size="sm" variant="secondary">
              Registrar pago
            </Button>
          </form>
        )}
        <form action={giftCredits.bind(null, business.id)} className="flex items-center gap-1.5">
          <Input name="credits" type="number" min="1" step="1" required placeholder="Créditos" aria-label="Créditos de regalo" className="h-8 w-24 text-xs" />
          <Button type="submit" size="sm" variant="ghost">
            Regalar
          </Button>
        </form>
        {business.billingOverride === "free" || business.billingOverride === "blocked" ? (
          <form action={setBillingOverride.bind(null, business.id, null)}>
            <Button type="submit" size="sm" variant="ghost">
              {business.billingOverride === "free" ? "Quitar cortesía" : "Desbloquear"}
            </Button>
          </form>
        ) : (
          <>
            <form action={setBillingOverride.bind(null, business.id, "free")}>
              <Button type="submit" size="sm" variant="ghost">
                Cortesía
              </Button>
            </form>
            <form action={setBillingOverride.bind(null, business.id, "blocked")}>
              <Button type="submit" size="sm" variant="destructive">
                Bloquear
              </Button>
            </form>
          </>
        )}
      </div>
    </li>
  );
}
