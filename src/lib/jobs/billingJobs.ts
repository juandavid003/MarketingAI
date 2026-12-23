import { prisma } from "@/lib/prisma";
import { formatCredits } from "@/lib/plan";
import { formatDate, formatUsd, getBillingSettings, notify, escapeHtml } from "@/lib/billing";
import { reminderStageDue } from "@/lib/billingReminders";

// Monthly payment reminders by email to each business's owner: 5 days
// before, 1 day before and when it expires. Runs from publishScheduler; the
// stage is stored so each reminder goes out once per period.
export async function sendBillingReminders(now: Date = new Date()): Promise<number> {
  const soon = new Date(now.getTime() + 5 * 86_400_000);
  const businesses = await prisma.business.findMany({
    where: {
      paidUntil: { not: null, lte: soon },
      reminderStage: { lt: 3 },
      billingOverride: null,
      isDemo: false,
      user: { role: "client", enabled: true },
    },
    select: { id: true, name: true, paidUntil: true, reminderStage: true, user: { select: { email: true } } },
  });
  if (businesses.length === 0) return 0;
  const { priceCents, creditsUsd } = await getBillingSettings();
  let sent = 0;
  for (const b of businesses) {
    const stage = reminderStageDue(b.paidUntil!, b.reminderStage, now);
    if (!stage) continue;
    // Claim first so two processes never email twice.
    const { count } = await prisma.business.updateMany({
      where: { id: b.id, reminderStage: b.reminderStage },
      data: { reminderStage: stage },
    });
    if (count === 0) continue;
    const name = escapeHtml(b.name);
    const when = formatDate(b.paidUntil!);
    const [subject, lines] =
      stage === 3
        ? [
            `${b.name}: tu suscripción venció`,
            [
              `La suscripción de <strong>${name}</strong> venció el ${when}. El negocio quedó en pausa y sus publicaciones programadas esperan.`,
              `Renueva por ${formatUsd(priceCents)} con PayPhone (se activa al instante) o por transferencia; incluye ${formatCredits(creditsUsd)} créditos de IA nuevos.`,
            ],
          ]
        : [
            `${b.name}: tu suscripción vence ${stage === 2 ? "mañana" : "en 5 días"}`,
            [
              `La suscripción mensual de <strong>${name}</strong> vence el ${when}.`,
              `Renueva por ${formatUsd(priceCents)} con PayPhone o por transferencia para no interrumpir tus publicaciones y recibir ${formatCredits(creditsUsd)} créditos de IA nuevos. Si pagas antes, no pierdes días.`,
            ],
          ];
    await notify(b.user.email, subject, lines, `/business/${b.id}/billing`);
    sent++;
  }
  return sent;
}
