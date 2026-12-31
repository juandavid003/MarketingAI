import Link from "next/link";
import {
  AlarmClock,
  BellRing,
  CalendarCheck,
  CheckCircle2,
  CirclePause,
  CreditCard,
  Landmark,
  Lock,
  PartyPopper,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { requireBusinessAccess } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { Notice } from "@/components/ui/Notice";
import { FormField, Input, Textarea } from "@/components/ui/Field";
import { formatDate, formatUsd, getBillingSettings, paymentLabel, quoteItem, subscriptionStatus } from "@/lib/billing";
import { creditBalance, platformAiReady } from "@/lib/credits";
import { CREDIT_PACKS, formatCredits, planParts, planReels, reelsFor } from "@/lib/plan";
import { LinkButton } from "@/components/ui/Button";
import { payphoneConfigured } from "@/lib/payphone";
import { reportTransfer, startPayphonePayment } from "../billing-actions";

const DAY = 86_400_000;
// Payment options and the reminder appear this many days before expiry
// (same window as the email reminder and the shell banner).
const REMINDER_DAYS = 5;

// Share of the current period still ahead (min 4% so the bar stays visible).
function remainingPct(start: Date, until: Date): number {
  const total = Math.max(DAY, until.getTime() - start.getTime());
  return Math.min(100, Math.max(4, ((until.getTime() - Date.now()) / total) * 100));
}

const METHOD_LABEL: Record<string, string> = { payphone: "PayPhone", transfer: "Transferencia", manual: "Registrado por MarketingAI" };
const STATUS: Record<string, { label: string; tone: "success" | "warning" | "danger" | "neutral" }> = {
  approved: { label: "Aprobado", tone: "success" },
  pending: { label: "En revisión", tone: "warning" },
  rejected: { label: "Rechazado", tone: "danger" },
  canceled: { label: "No completado", tone: "neutral" },
};

// The business's plan and credits: status, balance, packs of extra credits,
// pay with PayPhone (applied on the spot) or report a bank transfer (the
// admin approves it), and its payments. ?item= says what's being paid
// (lib/billing.ts quoteItem); by default the plan, when it's due.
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
  const { business, role, paid, chargeable } = await requireBusinessAccess(id, "work", { allowUnpaid: true });
  const isOwner = role === "owner";

  const [owner, settings, balance, aiReady, payments] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: business.userId }, select: { role: true } }),
    getBillingSettings(),
    creditBalance(id),
    platformAiReady(),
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
  const planCredits = formatCredits(settings.creditsUsd);
  const { systemUsd, creditsWorthUsd } = planParts(settings);
  // ok: paid with more than 5 days left (no payment options shown) · due:
  // 5 days or less (reminder + options) · unpaid: expired or never paid.
  const phase =
    status.kind === "active"
      ? status.daysLeft > REMINDER_DAYS
        ? "ok"
        : "due"
      : status.kind === "expired" || status.kind === "never"
        ? "unpaid"
        : status.kind === "blocked"
          ? "blocked"
          : "free";
  const canRecharge = paid && chargeable && isOwner;
  const picked = query.item?.startsWith("credits:") && canRecharge ? query.item : null;
  const item = picked ?? (phase === "due" || phase === "unpaid" ? "plan" : null);
  const quote = item && isOwner ? quoteItem(item, settings) : null;
  const amount = quote ? formatUsd(quote.amountCents) : "";

  // How much of the current period is left, for the progress bar.
  let leftPct = 0;
  if (status.kind === "active") {
    const current = payments.find(
      (p) => p.status === "approved" && p.periodEnd?.getTime() === status.until.getTime() && p.periodStart
    );
    const start = current?.periodStart ?? new Date(status.until.getTime() - 30 * DAY);
    leftPct = remainingPct(start, status.until);
  }

  return (
    <main className="app-page app-page-text">
      <PageHeader title="Plan y créditos" />

      <div className="space-y-3">
        {query.paid && (
          <div className="animate-pop flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-200">
            <PartyPopper className="size-5 shrink-0" />
            <span>
              <strong>¡Pago confirmado!</strong> Ya puedes usarlo en {business.name}. Te enviamos la constancia por correo.
            </span>
          </div>
        )}
        {query.reported && (
          <Notice tone="success">
            Recibimos el reporte de tu transferencia. En cuanto la confirmemos se aplica y te avisamos por correo.
          </Notice>
        )}
        {query.canceled && <Notice tone="warning">Cancelaste el pago. No se te cobró nada.</Notice>}
        {query.error && <Notice tone="danger">{query.error}</Notice>}
      </div>

      {/* ── Status ─────────────────────────────────────────────── */}
      {phase === "ok" && status.kind === "active" && (
        <section className="brand-gradient relative mt-6 overflow-hidden rounded-2xl p-6 text-white shadow-lg sm:p-8">
          <div className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-20 left-1/3 size-48 rounded-full bg-[#9dcbff]/20 blur-2xl" />
          <div className="relative">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
                <span className="size-1.5 rounded-full bg-emerald-300 shadow-[0_0_8px] shadow-emerald-300" /> Suscripción activa
              </span>
              <span className="text-xs font-medium text-white/70">AI Content Growth · {price}/mes</span>
            </div>
            <div className="mt-6 flex items-center gap-4">
              <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
                <ShieldCheck className="size-7" />
              </div>
              <div>
                <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Todo al día</h2>
                <p className="mt-0.5 text-white/80">
                  {business.name} está activo hasta el <strong className="text-white">{formatDate(status.until)}</strong>.
                </p>
              </div>
            </div>
            <div className="mt-7">
              <div className="flex items-baseline justify-between text-sm">
                <span>
                  <strong className="text-2xl font-semibold">{status.daysLeft}</strong> días restantes
                </span>
                <span className="text-white/70">Renueva el {formatDate(status.until)}</span>
              </div>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/15">
                <div className="animate-grow-x h-full origin-left rounded-full bg-gradient-to-r from-[#9dcbff] to-white" style={{ width: `${leftPct}%`, animationDuration: "900ms" }} />
              </div>
            </div>
            <p className="mt-5 flex items-center gap-2 text-sm text-white/75">
              <BellRing className="size-4 shrink-0" />
              No tienes que hacer nada ahora. Te avisaremos por aquí y por correo {REMINDER_DAYS} días antes de que venza.
            </p>
          </div>
        </section>
      )}

      {phase === "due" && status.kind === "active" && (
        <section className="relative mt-6 overflow-hidden rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 via-orange-50 to-white p-6 shadow-sm dark:border-amber-900/60 dark:from-amber-950/50 dark:via-orange-950/30 dark:to-transparent sm:p-8">
          <div className="flex flex-wrap items-start gap-4">
            <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300">
              <AlarmClock className="size-7 animate-float" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">Recordatorio de pago</p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight">
                Tu suscripción vence {status.daysLeft === 1 ? "mañana" : `en ${status.daysLeft} días`}
              </h2>
              <p className="mt-1 text-sm text-muted">
                El {formatDate(status.until)} termina tu mes. Renueva para que tus publicaciones programadas sigan saliendo sin pausa.
              </p>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-amber-100 dark:bg-amber-900/40">
                <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500" style={{ width: `${leftPct}%` }} />
              </div>
            </div>
          </div>
          {isOwner && !pendingTransfer && (
            <a
              href="#pagar"
              className="mt-5 inline-flex h-11 items-center gap-2 rounded-lg bg-brand px-5 text-[15px] font-semibold text-brand-foreground shadow-sm transition-all hover:bg-brand-hover"
            >
              Renovar ahora · {price}
            </a>
          )}
          {!isOwner && (
            <p className="mt-4 text-sm text-muted">El pago lo hace el dueño del negocio; avísale para que no se pause.</p>
          )}
        </section>
      )}

      {phase === "unpaid" && (
        <section className="brand-gradient relative mt-6 overflow-hidden rounded-2xl p-6 text-white shadow-lg sm:p-8">
          <div className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-white/10 blur-2xl" />
          <div className="relative">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
              {status.kind === "expired" ? <CirclePause className="size-3.5" /> : <Sparkles className="size-3.5" />}
              {status.kind === "expired" ? `En pausa desde el ${formatDate(status.since)}` : "Último paso"}
            </span>
            <h2 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">
              {status.kind === "expired" ? `Reactiva ${business.name}` : `Activa ${business.name}`}
            </h2>
            <p className="mt-2 max-w-xl text-white/80">
              {status.kind === "expired"
                ? "Tu información, campañas y publicaciones programadas siguen guardadas. Renueva y todo continúa donde lo dejaste."
                : "Tu departamento de contenido y marketing, con la IA incluida: no necesitas cuentas ni claves de nadie más."}
            </p>
            <div className="mt-5 flex items-end gap-1">
              <span className="text-4xl font-bold">{price}</span>
              <span className="pb-1 text-white/70">/mes por negocio · sin permanencia</span>
            </div>
            <p className="mt-2 font-medium">
              ${systemUsd} el sistema + ${creditsWorthUsd} en créditos ({planCredits} créditos cada mes): unos{" "}
              {planReels(settings.creditsUsd)} videos de 30 s con sus guiones, textos y campañas. Recargas cuando quieras.
            </p>
            <ol className="mt-6 grid gap-3 text-sm sm:grid-cols-3">
              {[
                { icon: CreditCard, t: "Paga en 1 minuto", d: "Tarjeta, PayPhone o transferencia" },
                { icon: Zap, t: "Se activa", d: "Al instante con PayPhone" },
                { icon: CalendarCheck, t: "Empieza a publicar", d: "Plan, piezas y calendario del mes" },
              ].map((step, i) => (
                <li key={step.t} className="flex items-start gap-3 rounded-xl bg-white/10 p-3 backdrop-blur">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/15 text-xs font-bold">
                    {i + 1}
                  </span>
                  <span>
                    <span className="block font-semibold">{step.t}</span>
                    <span className="text-white/70">{step.d}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {phase === "free" && (
        <Card className="mt-6 flex items-center gap-4">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
            <ShieldCheck className="size-6" />
          </div>
          <div>
            <p className="text-lg font-semibold">
              {status.kind === "demo"
                ? "Negocio de demostración"
                : status.kind === "owner_admin"
                  ? "Negocio de la plataforma"
                  : "Cortesía de MarketingAI"}
            </p>
            <p className="text-sm text-muted">Este negocio está activo y no tiene cobro mensual.</p>
          </div>
        </Card>
      )}

      {phase === "blocked" && (
        <Card className="mt-6 flex items-center gap-4 border-red-200 dark:border-red-900/60">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600 dark:bg-red-950/50">
            <CirclePause className="size-6" />
          </div>
          <div>
            <p className="text-lg font-semibold">Suscripción suspendida</p>
            <p className="text-sm text-muted">MarketingAI pausó este negocio. Escríbenos para reactivarlo.</p>
          </div>
        </Card>
      )}

      {phase === "unpaid" && !isOwner && (
        <Notice tone="warning" className="mt-6">
          El pago lo hace el dueño del negocio. Avísale para reactivarlo.
        </Notice>
      )}

      {phase === "ok" && pendingTransfer && (
        <Notice tone="warning" className="mt-4">
          Tu transferencia N.º {pendingTransfer.reference} está en revisión; al aprobarla se aplica sola.
        </Notice>
      )}

      {/* ── Credits ─────────────────────────────────────────────── */}
      {paid && balance.metered && (
        <section id="creditos" className="mt-8 scroll-mt-6">
          <h2 className="text-lg font-semibold">Tus créditos</h2>
          <Card className="mt-3">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-3xl font-bold tracking-tight tabular-nums">{formatCredits(balance.leftUsd)}</p>
                <p className="text-sm text-muted">créditos · alcanzan para unos {reelsFor(balance.leftUsd)} videos de 30 s</p>
              </div>
              {isOwner && (
                <Link href={`/business/${id}/settings`} className="text-sm font-semibold text-brand hover:underline">
                  Ver en qué se usaron →
                </Link>
              )}
            </div>
            <dl className="mt-4 grid gap-3 border-t border-border pt-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted">Del plan</dt>
                <dd className="font-semibold tabular-nums">
                  {balance.renewsAt
                    ? `${formatCredits(balance.planLeftUsd)} de ${formatCredits(balance.planTotalUsd)} · hasta el ${formatDate(balance.renewsAt)}`
                    : "Llegan con tu próximo pago del plan"}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Extra (no vencen)</dt>
                <dd className="font-semibold tabular-nums">{formatCredits(Math.max(0, balance.extraUsd))}</dd>
              </div>
            </dl>
          </Card>

          {canRecharge && (
            <>
              <h3 className="mt-6 font-semibold">¿Necesitas más? Recarga créditos</h3>
              <p className="mt-1 text-sm text-muted">Primero se usan los del plan y después los extra, que no vencen.</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {CREDIT_PACKS.map((p) => (
                  <Card key={p.id} className={`flex flex-col p-4 ${item === `credits:${p.id}` ? "ring-2 ring-brand" : ""}`}>
                    <p className="text-xl font-bold tabular-nums">{formatCredits(p.creditsUsd)}</p>
                    <p className="flex-1 text-sm text-muted">créditos · ≈ {reelsFor(p.creditsUsd)} videos de 30 s</p>
                    <LinkButton href={`/business/${id}/billing?item=credits:${p.id}#pagar`} variant="secondary" size="sm" className="mt-3">
                      Recargar {formatUsd(p.priceCents)}
                    </LinkButton>
                  </Card>
                ))}
              </div>
            </>
          )}
          <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-muted">
            <Badge tone="brand">Próximamente</Badge> Respuestas automáticas a los comentarios y mensajes de tus videos, con tus
            mismos créditos.
          </p>
        </section>
      )}

      {quote && !aiReady && (
        <Notice tone="warning" className="mt-8">
          Estamos terminando de activar los planes con IA incluida. En unas horas podrás pagar desde aquí.
        </Notice>
      )}

      {/* ── Payment: the plan when due or unpaid, or the chosen pack ── */}
      {item && quote && aiReady && (
        <section id="pagar" className="mt-8 scroll-mt-6">
          <h2 className="text-lg font-semibold">{quote.label} · {amount}</h2>
          <p className="mt-1 text-sm text-muted">
            {quote.kind === "credits"
              ? "Se suman a tu saldo y no vencen."
              : phase === "due"
              ? "El mes nuevo empieza cuando termina el actual: pagar antes no te hace perder días."
              : "Cada negocio se paga por separado. La IA ya está incluida en los créditos del plan."}
          </p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <Card className="relative flex flex-col ring-2 ring-brand/30">
              <span className="absolute -top-2.5 right-4 rounded-full bg-brand px-2.5 py-0.5 text-[11px] font-semibold text-brand-foreground shadow-sm">
                Activación inmediata
              </span>
              <div className="flex items-center gap-2 font-semibold">
                <CreditCard className="size-5 text-brand" /> Tarjeta o PayPhone
              </div>
              <p className="mt-2 flex-1 text-sm text-muted">
                Paga {amount} con tarjeta de crédito/débito o con la app PayPhone. {quote.kind === "credits"
                  ? "Los créditos llegan al instante."
                  : phase === "due"
                    ? "Se suma un mes al instante."
                    : "El negocio se activa al instante."}
              </p>
              {payphoneConfigured() ? (
                <form action={startPayphonePayment.bind(null, id, item)} className="mt-4">
                  <SubmitButton size="lg" className="w-full" pendingLabel="Abriendo PayPhone…">
                    Pagar {amount} con PayPhone
                  </SubmitButton>
                </form>
              ) : (
                <p className="mt-4 rounded-lg bg-surface-2 px-3 py-2 text-sm text-muted">
                  Muy pronto. Por ahora paga por transferencia.
                </p>
              )}
              <p className="mt-2 flex items-center justify-center gap-1 text-xs text-faint">
                <Lock className="size-3" /> Pago seguro procesado por PayPhone
              </p>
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
                Transfiere {amount} y repórtalo aquí. Lo aplicamos en cuanto confirmemos el depósito.
              </p>
              {pendingTransfer ? (
                <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                  Tu transferencia N.º {pendingTransfer.reference} está en revisión.
                </p>
              ) : (
                <form action={reportTransfer.bind(null, id, item)} className="mt-4 space-y-3">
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
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <ReceiptText className="size-5 text-muted" /> Historial de pagos
        </h2>
        {payments.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Todavía no hay pagos de este negocio.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-surface">
            {payments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                <div>
                  <p className="font-medium">
                    {p.amountCents > 0 ? formatUsd(p.amountCents) : "Cortesía"} · {paymentLabel(p)} · {METHOD_LABEL[p.method] ?? p.method}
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
