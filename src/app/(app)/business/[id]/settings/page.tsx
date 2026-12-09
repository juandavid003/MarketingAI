import { notFound } from "next/navigation";
import { CheckCircle2, Circle, Sparkles, Clapperboard, Gauge } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/dal";
import { can } from "@/lib/access";
import { OwnerOnlyNotice } from "@/components/business/sections";
import { clearAiSettings, saveUsageCaps } from "../actions";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import AiSettingsForm from "./AiSettingsForm";
import { VideoAiForm } from "./VideoAiForm";
import { clearHiggsfieldKey } from "./video-ai-actions";
import { VIDEO_PROVIDERS, parseVideoModels, resolveVideoModel } from "@/lib/videoGen";
import { availableVideoProviderIds } from "@/lib/videoGen/credentials";
import { stackStatus, PLATFORM_TIPS } from "@/lib/videoGen/recommend";
import { usageForMonth } from "@/lib/aiUsageServer";
import { monthStart } from "@/lib/usage";
import {
  formatTokens,
  formatUsd,
  projectMonth,
  resolveClaudeModel,
  CLAUDE_MODELS,
  type ProviderSummary,
} from "@/lib/aiUsage";

const KEY_WHERE = {
  higgsfield: "necesita su key (abajo)",
} as const;

// Negocio → Claves y consumo. The system runs on two AIs, each on the
// client's own account: Claude (strategy, copy, reviews) and Higgsfield
// (video scenes and images). Here the owner saves both keys and sees what
// each part of the system cost this month, with an optional monthly cap.
export default async function AiSettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; campaign_error?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  // Features that need a key send the owner here with the reason.
  const redirectError = sp.error ?? sp.campaign_error;

  const { role } = await requireBusinessAccess(id);
  if (!can(role, "manage_settings")) {
    return <OwnerOnlyNotice title="Claves y consumo" what="Las API keys de Claude y Higgsfield" />;
  }

  const business = await prisma.business.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      aiApiKeyEncrypted: true,
      aiModel: true,
      aiConfiguredAt: true,
      videoAiProvider: true,
      videoAiModels: true,
      higgsfieldApiKeyEncrypted: true,
      claudeMonthlyCapUsd: true,
      higgsfieldMonthlyCapUsd: true,
    },
  });
  if (!business) notFound();

  const thisMonth = monthStart();
  const lastMonth = new Date(Date.UTC(thisMonth.getUTCFullYear(), thisMonth.getUTCMonth() - 1, 1));
  const [usage, previous] = await Promise.all([usageForMonth(id, thisMonth), usageForMonth(id, lastMonth, thisMonth)]);

  const hasClaude = business.aiApiKeyEncrypted != null;
  const hasHiggsfield = business.higgsfieldApiKeyEncrypted != null;
  const availableVideo = availableVideoProviderIds(business);
  const videoModels = parseVideoModels(business.videoAiModels);
  const stack = stackStatus({ anthropic: hasClaude, higgsfield: hasHiggsfield });
  const claudeModel = resolveClaudeModel(business.aiModel);
  const claudeModelLabel = CLAUDE_MODELS.find((m) => m.id === claudeModel)?.label.split(" — ")[0] ?? claudeModel;
  const monthName = new Date().toLocaleDateString("es", { month: "long", year: "numeric" });

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <PageHeader
        title="Claves y consumo"
        description={`${business.name} funciona con dos IAs, cada una con tu propia cuenta: Claude piensa (estrategia, campañas, guiones, textos y revisiones) y Higgsfield produce (escenas de video e imágenes). Tú pagas directamente lo que consumes; aquí ves cuánto va cada una.`}
      />

      {redirectError && (
        <Notice tone="warning" className="mb-4">
          {redirectError}
        </Notice>
      )}

      {/* ---- Consumo del mes ---- */}
      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Gauge className="size-5 text-brand" /> Consumo de {monthName}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <UsageCard
            title="Claude"
            summary={usage.claude}
            previousUsd={previous.claude.costUsd}
            cap={business.claudeMonthlyCapUsd}
            detail={`${formatTokens(usage.claude.inputTokens)} tokens leídos · ${formatTokens(usage.claude.outputTokens)} escritos · ${usage.claude.calls} solicitudes`}
            consoleUrl="https://console.anthropic.com/usage"
            consoleLabel="Ver cobro real en Anthropic"
          />
          <UsageCard
            title="Higgsfield"
            summary={usage.higgsfield}
            previousUsd={previous.higgsfield.costUsd}
            cap={business.higgsfieldMonthlyCapUsd}
            detail={`${usage.higgsfield.calls} generaciones · ${Math.round(usage.higgsfield.units)} s de video o imágenes`}
            consoleUrl="https://console.higgsfield.ai"
            consoleLabel="Ver saldo en Higgsfield"
          />
        </div>
        <p className="text-xs text-faint">
          Claude: estimado con los precios públicos de Anthropic por token. Higgsfield: el precio que Higgsfield calcula
          para tu cuenta antes de cada generación (las fallidas o bloqueadas no se cobran). El cobro real siempre está en
          la consola de cada proveedor.
        </p>

        <form action={saveUsageCaps.bind(null, business.id)} className="rounded-md border border-border p-4">
          <p className="text-sm font-medium">Topes mensuales (opcional)</p>
          <p className="mt-1 text-xs text-muted">
            Al llegar al tope, el sistema deja de usar esa IA hasta el día 1 o hasta que lo subas. Déjalo vacío para no
            tener tope.
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="claudeCap" className="text-xs">
                Claude (US$ al mes)
              </Label>
              <Input id="claudeCap" name="claudeCap" inputMode="decimal" defaultValue={business.claudeMonthlyCapUsd ?? ""} placeholder="Sin tope" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="higgsfieldCap" className="text-xs">
                Higgsfield (US$ al mes)
              </Label>
              <Input
                id="higgsfieldCap"
                name="higgsfieldCap"
                inputMode="decimal"
                defaultValue={business.higgsfieldMonthlyCapUsd ?? ""}
                placeholder="Sin tope"
              />
            </div>
          </div>
          <Button type="submit" size="sm" variant="secondary" className="mt-3">
            Guardar topes
          </Button>
        </form>
      </section>

      {/* ---- Claude ---- */}
      <section className="mt-12 space-y-3 border-t border-border pt-8">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Sparkles className="size-5 text-brand" /> Claude — el cerebro
        </h2>
        <p className="text-sm text-muted">
          Detecta oportunidades, arma campañas, escribe guiones y textos por red, revisa tus tomas mirando fotogramas,
          edita tus videos subidos y aprende de los resultados.
        </p>
        {hasClaude && (
          <ConfiguredRow
            label={`Claude conectado · ${claudeModelLabel}`}
            onClear={clearAiSettings.bind(null, business.id)}
          />
        )}
        <AiSettingsForm businessId={business.id} model={business.aiModel} />
      </section>

      {/* ---- Higgsfield ---- */}
      <section className="mt-12 space-y-3 border-t border-border pt-8">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Clapperboard className="size-5 text-brand" /> Higgsfield — la producción
        </h2>
        <p className="text-sm text-muted">
          Claude escribe la descripción de cada escena y Higgsfield genera el video, con la voz del guion; también genera
          las imágenes de tus campañas. Sirve para una escena que no puedes grabar o para el video completo.
        </p>
        {hasHiggsfield && (
          <ConfiguredRow label="Higgsfield: key guardada" onClear={clearHiggsfieldKey.bind(null, business.id)} />
        )}
        <VideoAiForm
          businessId={business.id}
          preferred={business.videoAiProvider}
          hasHiggsfieldKey={hasHiggsfield}
          providers={VIDEO_PROVIDERS.map((p) => ({
            id: p.id,
            label: p.label,
            strengths: p.strengths,
            keyWhere: KEY_WHERE[p.keySource],
            available: availableVideo.includes(p.id),
            defaultModel: resolveVideoModel(p, null),
            model: videoModels[p.id] ?? "",
            suggestedModels: p.suggestedModels,
          }))}
        />
      </section>

      {/* ---- Qué hace cada una ---- */}
      <section className="mt-12 space-y-4 border-t border-border pt-8">
        <h2 className="text-lg font-semibold">Qué hace cada IA</h2>
        <ul className="divide-y divide-border rounded-md border border-border">
          {stack.map((row) => (
            <li key={row.job} className="flex gap-3 p-3 text-sm">
              {row.ready ? (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-green-600 dark:text-green-400" />
              ) : (
                <Circle className="mt-0.5 size-4 shrink-0 text-faint" />
              )}
              <div className="min-w-0">
                <p>
                  <span className="font-medium">{row.job}:</span> {row.pick}
                  {!row.ready && <span className="text-muted"> · falta la key</span>}
                </p>
                <p className="text-muted">{row.why}</p>
              </div>
            </li>
          ))}
        </ul>
        <details className="text-sm">
          <summary className="cursor-pointer font-medium">Cómo publicar en cada red</summary>
          <ul className="mt-2 space-y-1.5 text-muted">
            {PLATFORM_TIPS.map((t) => (
              <li key={t.platform}>
                <span className="font-medium text-foreground">{t.platform}</span> ({t.format}): {t.tip}
              </li>
            ))}
          </ul>
        </details>
      </section>
    </main>
  );
}

function UsageCard({
  title,
  summary,
  previousUsd,
  cap,
  detail,
  consoleUrl,
  consoleLabel,
}: {
  title: string;
  summary: ProviderSummary;
  previousUsd: number;
  cap: number | null;
  detail: string;
  consoleUrl: string;
  consoleLabel: string;
}) {
  const projected = projectMonth(summary.costUsd);
  const pct = cap ? Math.min(100, (summary.costUsd / cap) * 100) : null;
  return (
    <Card className="p-4">
      <p className="text-sm font-medium text-muted">{title}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{formatUsd(summary.costUsd)}</p>
      <p className="text-xs text-muted">
        {summary.costUsd > 0 && `Proyección del mes: ${formatUsd(projected)} · `}Mes anterior: {formatUsd(previousUsd)}
      </p>
      {pct != null && (
        <div className="mt-2">
          <div className="h-1.5 rounded-full bg-border">
            <div
              className={`h-1.5 rounded-full ${pct >= 90 ? "bg-red-500" : pct >= 70 ? "bg-amber-500" : "bg-brand"}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-muted">
            {Math.round(pct)}% del tope de {formatUsd(cap!)}
          </p>
        </div>
      )}
      <p className="mt-2 text-xs text-faint">{detail}</p>
      {summary.byFeature.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm">
          {summary.byFeature.map((f) => (
            <li key={f.feature} className="flex justify-between gap-2">
              <span className="text-muted">
                {f.label} <span className="text-faint">({f.calls})</span>
              </span>
              <span className="tabular-nums">{formatUsd(f.costUsd)}</span>
            </li>
          ))}
        </ul>
      )}
      <a href={consoleUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-xs text-brand hover:underline">
        {consoleLabel} →
      </a>
    </Card>
  );
}

function ConfiguredRow({ label, onClear }: { label: string; onClear: () => Promise<void> }) {
  return (
    <Card className="flex items-center justify-between gap-4 p-4">
      <p className="flex items-center gap-1.5 text-sm">
        <CheckCircle2 className="size-4 text-green-600 dark:text-green-400" />
        {label}
      </p>
      <form action={onClear}>
        <Button type="submit" variant="secondary" size="sm" className="shrink-0">
          Quitar
        </Button>
      </form>
    </Card>
  );
}
