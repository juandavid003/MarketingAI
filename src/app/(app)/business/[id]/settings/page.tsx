import { notFound } from "next/navigation";
import {
  CheckCircle2,
  Circle,
  Sparkles,
  Clapperboard,
  Gauge,
  Cpu,
  Image as ImageIcon,
  Share2,
  ArrowUpRight,
  Wand2,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/dal";
import { can } from "@/lib/access";
import { decryptSecret } from "@/lib/crypto";
import { creditBalance } from "@/lib/credits";
import { CreditUsage } from "./CreditUsage";
import { OwnerOnlyNotice } from "@/components/business/sections";
import { clearAiSettings, saveAiSettings, saveClaudeModel, saveUsageCaps } from "../actions";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { Badge } from "@/components/ui/Badge";
import { KeyConnect } from "./KeyConnect";
import { ModelPicker, type ModelOption } from "./ModelPicker";
import { clearHiggsfieldKey, saveHiggsfieldKey, saveVideoModel } from "./video-ai-actions";
import { videoModelChoice } from "@/lib/videoGen";
import { stackStatus, PLATFORM_TIPS } from "@/lib/videoGen/recommend";
import { usageForMonth } from "@/lib/aiUsageServer";
import { monthStart } from "@/lib/usage";
import { formatTokens, formatUsd, projectMonth, resolveClaudeModel, featureLabel, type ProviderSummary, type UsageFeature } from "@/lib/aiUsage";
import {
  CLAUDE_AUTO,
  CLAUDE_CHOICES,
  CLAUDE_ROUTE_EXPLAINED,
  IMAGE_MODEL_INFO,
  VIDEO_AUTO,
  VIDEO_MODELS,
  approxUsd,
  campaignBundleCost,
  claudeShortName,
  isClaudeAuto,
  isVideoAuto,
  recommendVideoModel,
  typicalClaudeCost,
  videoClipCost,
  videoModelName,
  type SceneForModel,
} from "@/lib/aiCatalog";

// Negocio → Consumo de IA. The system runs on two AIs, each on the client's
// own account: Claude (strategy, copy, reviews) and Higgsfield (video scenes
// and images). Here the owner connects both (one field each), picks the
// models — always with a recommendation and its price — and sees what each
// part of the system cost this month, with an optional monthly cap.

// A typical 30 s reel: five 6 s scenes, as automatic mode would see them.
const SAMPLE_REEL: SceneForModel[] = [
  { kind: "action", hasVoice: true }, // spoken hook
  { kind: "still", hasVoice: true }, // product with voice-over
  { kind: "action", hasVoice: false }, // hands at work
  { kind: "still", hasVoice: false }, // detail shot
  { kind: "mixed", hasVoice: true }, // call to action
];
const SCENE_SECONDS = 6;

const COST_ROWS: { feature: UsageFeature; label: string }[] = [
  { feature: "opportunities", label: "Detectar oportunidades" },
  { feature: "campaign", label: "Crear una campaña" },
  { feature: "script", label: "Escribir un guion" },
  { feature: "copy", label: "Textos para todas las redes" },
  { feature: "take_review", label: "Revisar una toma" },
  { feature: "video_edit", label: "Editar un video subido" },
  { feature: "assistant", label: "Una pregunta al asistente" },
];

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
    return <OwnerOnlyNotice title="Consumo de IA" what="El consumo de créditos" />;
  }

  // Clients run on the platform's AI: only what their credits went to. The
  // rest of this page (keys, models, caps) is for the platform owner's own
  // businesses.
  if ((await creditBalance(id)).metered) return <CreditUsage businessId={id} error={redirectError} />;

  const business = await prisma.business.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      aiApiKeyEncrypted: true,
      aiModel: true,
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
  const claudeChoice = isClaudeAuto(business.aiModel) ? CLAUDE_AUTO : business.aiModel!.trim();
  const videoChoice = videoModelChoice(business.videoAiModels);
  const stack = stackStatus({ anthropic: hasClaude, higgsfield: hasHiggsfield });
  const monthName = new Date().toLocaleDateString("es", { month: "long", year: "numeric" });
  const total = usage.claude.costUsd + usage.higgsfield.costUsd;

  // ---- Claude options ----
  const claudeOptions: ModelOption[] = CLAUDE_CHOICES.map((c) => ({
    id: c.id,
    title: c.name,
    tagline: c.tagline,
    description: c.bestFor,
    quality: c.quality,
    recommended: c.recommended,
    facts: [
      `Campaña completa ${approxUsd(campaignBundleCost(c.id))}`,
      c.id === CLAUDE_AUTO ? "Opus + Sonnet según la tarea" : priceLine(c.id),
    ],
  }));
  // A model saved before this catalog (typed by hand) stays selectable.
  if (!claudeOptions.some((o) => o.id === claudeChoice)) {
    claudeOptions.push({
      id: claudeChoice,
      title: claudeChoice,
      tagline: "Tu modelo actual",
      description: "Un modelo elegido antes. Puedes seguir usándolo o pasarte a uno de la lista.",
      quality: 4,
      facts: [`Campaña completa ${approxUsd(campaignBundleCost(claudeChoice))}`],
    });
  }

  // ---- Higgsfield options ----
  const reelCost = (pick: (s: SceneForModel) => string) =>
    SAMPLE_REEL.reduce((sum, s) => sum + (videoClipCost(pick(s), SCENE_SECONDS) ?? 0), 0);
  const autoReel = reelCost((s) => recommendVideoModel(s).model);
  const videoOptions: ModelOption[] = [
    {
      id: VIDEO_AUTO,
      title: "Automático por escena",
      tagline: "El modelo justo para cada escena",
      description:
        "Seedance 2.0 solo donde hay voz, Kling Pro para personas en acción y Kling Standard para producto y lugar. Te avisamos en cada escena cuál y por qué.",
      quality: 5,
      recommended: true,
      facts: [`Reel de 30 s (5 escenas) ${approxUsd(autoReel)}`, "Mezcla Seedance + Kling"],
    },
    ...VIDEO_MODELS.map((m) => ({
      id: m.id,
      title: m.name,
      tagline: m.tagline,
      description: m.bestFor,
      quality: m.quality,
      facts: [
        `Reel de 30 s ${approxUsd(reelCost(() => m.id))}`,
        `US$${m.usdPerSecond.toFixed(3).replace(".", ",")}/s · ${m.resolution} · ${m.sound ? "con sonido" : "sin sonido"}`,
      ],
    })),
  ];

  const claudeSuffix = keySuffix(business.aiApiKeyEncrypted);
  const higgsfieldSuffix = keySuffix(business.higgsfieldApiKeyEncrypted);

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 md:px-8">
      <PageHeader
        eyebrow={business.name}
        title="IA y consumo"
        description="Tu negocio trabaja con dos IAs en tus propias cuentas: Claude piensa y escribe, Higgsfield produce video e imágenes. Conéctalas, elige los modelos y controla lo que gastas."
      />

      {redirectError && (
        <Notice tone="warning" className="mb-6">
          {redirectError}
        </Notice>
      )}

      {/* ---- 1. Conexiones ---- */}
      <SectionTitle n={1} title="Conecta tus cuentas" hint="Una key por IA. La verificamos gratis antes de guardarla." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            icon={Sparkles}
            title="Claude"
            description="El cerebro: estrategia, campañas, guiones, textos y revisiones."
            actions={hasClaude ? <Badge tone="success">Activo</Badge> : <Badge tone="warning">Falta</Badge>}
          />
          <div className="mt-4">
            <KeyConnect
              saveAction={saveAiSettings.bind(null, business.id)}
              clearAction={clearAiSettings.bind(null, business.id)}
              connected={hasClaude}
              suffix={claudeSuffix}
              placeholder="sk-ant-..."
              getKeyUrl="https://console.anthropic.com/settings/keys"
              getKeyLabel="console.anthropic.com"
              hint="Cópiala y pégala aquí. Empieza con sk-ant-."
            />
          </div>
        </Card>
        <Card>
          <CardHeader
            icon={Clapperboard}
            title="Higgsfield"
            description="La producción: escenas de video con voz e imágenes de campaña."
            actions={hasHiggsfield ? <Badge tone="success">Activo</Badge> : <Badge tone="warning">Falta</Badge>}
          />
          <div className="mt-4">
            <KeyConnect
              saveAction={saveHiggsfieldKey.bind(null, business.id)}
              clearAction={clearHiggsfieldKey.bind(null, business.id)}
              connected={hasHiggsfield}
              suffix={higgsfieldSuffix}
              placeholder="KEY_ID:KEY_SECRET"
              getKeyUrl="https://console.higgsfield.ai"
              getKeyLabel="la consola de Higgsfield"
              hint="Pega el ID y el secreto juntos (ID:secreto) o separados por un espacio."
            />
          </div>
        </Card>
      </div>

      {/* ---- 2. Consumo ---- */}
      <SectionTitle
        n={2}
        title={`Consumo de ${monthName}`}
        hint="Lo que cada IA le costó a tu cuenta, por parte del sistema. También lo ves arriba en cada página."
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total del mes" value={formatUsd(total)} sub={`Mes anterior ${formatUsd(previous.claude.costUsd + previous.higgsfield.costUsd)}`} strong />
        <Stat label="Proyección a fin de mes" value={formatUsd(projectMonth(total))} sub="Al ritmo de este mes" />
        <Stat label="Claude" value={formatUsd(usage.claude.costUsd)} sub={`${usage.claude.calls} solicitudes · ${formatTokens(usage.claude.inputTokens + usage.claude.outputTokens)} tokens`} />
        <Stat label="Higgsfield" value={formatUsd(usage.higgsfield.costUsd)} sub={`${usage.higgsfield.calls} generaciones · ${Math.round(usage.higgsfield.units)} s / imágenes`} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <UsageBreakdown
          title="Claude"
          icon={Sparkles}
          summary={usage.claude}
          cap={business.claudeMonthlyCapUsd}
          consoleUrl="https://console.anthropic.com/usage"
          consoleLabel="Cobro real en Anthropic"
        />
        <UsageBreakdown
          title="Higgsfield"
          icon={Clapperboard}
          summary={usage.higgsfield}
          cap={business.higgsfieldMonthlyCapUsd}
          consoleUrl="https://console.higgsfield.ai"
          consoleLabel="Saldo en Higgsfield"
        />
      </div>

      <Card className="mt-4">
        <form action={saveUsageCaps.bind(null, business.id)} className="flex flex-wrap items-end gap-4">
          <div className="min-w-[220px] flex-1">
            <p className="flex items-center gap-2 font-semibold">
              <Gauge className="size-4 text-brand" /> Topes mensuales
            </p>
            <p className="mt-0.5 text-sm text-muted">
              Al llegar al tope, el sistema deja de usar esa IA hasta el día 1 o hasta que lo subas. Vacío = sin tope.
            </p>
          </div>
          <div className="w-36 space-y-1">
            <Label htmlFor="claudeCap" className="text-xs">
              Claude (US$/mes)
            </Label>
            <Input id="claudeCap" name="claudeCap" inputMode="decimal" defaultValue={business.claudeMonthlyCapUsd ?? ""} placeholder="Sin tope" />
          </div>
          <div className="w-36 space-y-1">
            <Label htmlFor="higgsfieldCap" className="text-xs">
              Higgsfield (US$/mes)
            </Label>
            <Input id="higgsfieldCap" name="higgsfieldCap" inputMode="decimal" defaultValue={business.higgsfieldMonthlyCapUsd ?? ""} placeholder="Sin tope" />
          </div>
          <Button type="submit" variant="secondary">
            Guardar topes
          </Button>
        </form>
      </Card>
      <p className="mt-2 text-xs text-faint">
        Claude: estimado con los precios públicos de Anthropic por token. Higgsfield: el precio que Higgsfield calcula para
        tu cuenta antes de cada generación (las fallidas o bloqueadas no se cobran). El cobro real siempre está en la
        consola de cada proveedor.
      </p>

      {/* ---- 3. Modelos ---- */}
      <SectionTitle
        n={3}
        title="Elige los modelos"
        hint="Siempre te recomendamos el que da el mejor resultado en redes por lo que cuesta. El más caro no siempre es el mejor para cada tarea."
      />

      <Card>
        <CardHeader
          icon={Cpu}
          title="Claude: quién piensa y escribe"
          description={`Ahora: ${claudeChoice === CLAUDE_AUTO ? "Automático" : claudeShortName(claudeChoice)}. Se guarda al hacer clic.`}
        />
        <div className="mt-5">
          <ModelPicker action={saveClaudeModel.bind(null, business.id)} options={claudeOptions} value={claudeChoice} />
        </div>

        <div className="mt-2 grid gap-4 lg:grid-cols-2">
          <div className="rounded-lg border border-border bg-surface-2 p-4">
            <p className="text-sm font-semibold">Cómo reparte el modo automático</p>
            <ul className="mt-2 space-y-2.5">
              {CLAUDE_ROUTE_EXPLAINED.map((r) => (
                <li key={r.model} className="text-sm">
                  <Badge tone="brand">{r.model}</Badge>
                  <p className="mt-1 font-medium">{r.tasks}</p>
                  <p className="text-muted">{r.why}</p>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-lg border border-border bg-surface-2 p-4">
            <p className="text-sm font-semibold">Cuánto cuesta cada acción con tu elección</p>
            <table className="mt-2 w-full text-sm">
              <tbody className="divide-y divide-border">
                {COST_ROWS.map((r) => (
                  <tr key={r.feature}>
                    <td className="py-1.5 pr-2">{r.label}</td>
                    <td className="py-1.5 pr-2 text-xs text-faint">{claudeShortName(resolveClaudeModel(business.aiModel, r.feature))}</td>
                    <td className="py-1.5 text-right font-semibold tabular-nums">{approxUsd(typicalClaudeCost(business.aiModel, r.feature))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-faint">Promedios por acción; el costo real de cada una queda registrado arriba.</p>
          </div>
        </div>
      </Card>

      <Card className="mt-4">
        <CardHeader
          icon={Clapperboard}
          title="Higgsfield: quién hace las escenas de video"
          description={`Ahora: ${isVideoAuto(videoChoice) ? "Automático por escena" : videoModelName(videoChoice)}. Igual puedes cambiarlo en cada escena antes de generar.`}
        />
        <div className="mt-5">
          <ModelPicker
            action={saveVideoModel.bind(null, business.id)}
            options={videoOptions}
            value={isVideoAuto(videoChoice) || !videoOptions.some((o) => o.id === videoChoice) ? VIDEO_AUTO : videoChoice}
          />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface-2 p-4 text-sm">
          <ImageIcon className="size-4 text-brand" />
          <p className="min-w-0 flex-1">
            <span className="font-semibold">Imágenes de campaña: Higgsfield {IMAGE_MODEL_INFO.name}</span>
            <span className="text-muted"> · {IMAGE_MODEL_INFO.bestFor}</span>
          </p>
          <span className="font-semibold tabular-nums">{approxUsd(IMAGE_MODEL_INFO.usdPerImage)} por imagen</span>
        </div>
        <p className="mt-2 text-xs text-faint">
          Precios de lista de Higgsfield (diciembre 2026). Antes de cada generación le preguntamos a Higgsfield el precio exacto
          para tu cuenta y lo respetamos contra tu tope.
        </p>
      </Card>

      {/* ---- 4. Qué hace cada IA ---- */}
      <SectionTitle n={4} title="Qué hace cada IA" hint="Lo que ya puedes hacer con tus cuentas conectadas." />
      <div className="grid gap-3 sm:grid-cols-2">
        {stack.map((row) => (
          <Card key={row.job} className="p-4">
            <div className="flex items-start gap-3">
              {row.ready ? (
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Circle className="mt-0.5 size-5 shrink-0 text-faint" />
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold">{row.job}</p>
                <p className="text-sm font-medium text-brand">
                  {row.pick}
                  {!row.ready && <span className="font-normal text-muted"> · falta la key</span>}
                </p>
                <p className="mt-1 text-sm text-muted">{row.why}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Card className="mt-4">
        <CardHeader
          icon={Share2}
          title="Cómo publicar en cada red"
          description="Al publicar, el texto y el formato del video se adaptan solos a cada red, sin volver a gastar tokens."
          actions={
            <Badge tone="success">
              <Wand2 className="size-3" /> Sin costo de IA
            </Badge>
          }
        />
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {PLATFORM_TIPS.map((t) => (
            <div key={t.platform} className="rounded-lg border border-border bg-surface-2 p-3 text-sm">
              <p className="flex items-center justify-between gap-2 font-semibold">
                {t.platform} <span className="text-xs font-medium text-faint">{t.format}</span>
              </p>
              <p className="mt-1 text-muted">{t.tip}</p>
            </div>
          ))}
        </div>
      </Card>
    </main>
  );
}

function keySuffix(encrypted: string | null): string | null {
  if (!encrypted) return null;
  try {
    return decryptSecret(encrypted).slice(-4);
  } catch {
    return null;
  }
}

function priceLine(model: string): string {
  const per = (n: number) => `US$${n.toLocaleString("es", { maximumFractionDigits: 2 })}`;
  const p = { "claude-fable-5-2": [8, 40], "claude-opus-5-5": [4, 20], "claude-sonnet-5-5": [2, 10], "claude-haiku-5-5": [0.1, 0.5] }[
    model
  ];
  return p ? `${per(p[0])} / ${per(p[1])} por millón de tokens` : "";
}

function SectionTitle({ n, title, hint }: { n: number; title: string; hint?: string }) {
  return (
    <div className="mb-4 mt-12 flex items-start gap-3 first:mt-0">
      <span className="brand-gradient grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold text-white shadow-sm">
        {n}
      </span>
      <div>
        <h2 className="text-lg font-bold tracking-tight">{title}</h2>
        {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
      </div>
    </div>
  );
}

function Stat({ label, value, sub, strong }: { label: string; value: string; sub?: string; strong?: boolean }) {
  return (
    <Card className={`p-4 ${strong ? "border-brand/30 bg-brand-soft/40" : ""}`}>
      <p className="text-xs font-semibold uppercase tracking-wide text-faint">{label}</p>
      <p className={`mt-1 text-2xl font-bold tracking-tight tabular-nums ${strong ? "text-brand" : ""}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-muted">{sub}</p>}
    </Card>
  );
}

function UsageBreakdown({
  title,
  icon: Icon,
  summary,
  cap,
  consoleUrl,
  consoleLabel,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  summary: ProviderSummary;
  cap: number | null;
  consoleUrl: string;
  consoleLabel: string;
}) {
  const pct = cap ? Math.min(100, (summary.costUsd / cap) * 100) : null;
  const max = Math.max(...summary.byFeature.map((f) => f.costUsd), 0.000001);
  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-semibold">
          <Icon className="size-4 text-brand" /> {title} por parte del sistema
        </p>
        <a href={consoleUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 text-xs font-semibold text-brand hover:underline">
          {consoleLabel} <ArrowUpRight className="size-3" />
        </a>
      </div>
      {pct != null && (
        <div className="mt-3">
          <div className="h-2 overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/10">
            <div
              className={`h-full rounded-full ${pct >= 90 ? "bg-red-500" : pct >= 70 ? "bg-amber-500" : "brand-gradient"}`}
              style={{ width: `${Math.max(2, pct)}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-muted">
            {Math.round(pct)}% del tope de {formatUsd(cap!)}
          </p>
        </div>
      )}
      {summary.byFeature.length === 0 ? (
        <p className="mt-3 text-sm text-muted">Nada todavía este mes.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {summary.byFeature.map((f) => (
            <li key={f.feature} className="text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-muted">
                  {featureLabel(f.feature)} <span className="text-faint">· {f.calls}</span>
                </span>
                <span className="font-semibold tabular-nums">{formatUsd(f.costUsd)}</span>
              </div>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-black/[0.05] dark:bg-white/[0.07]">
                <div className="brand-gradient h-full rounded-full opacity-70" style={{ width: `${(f.costUsd / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
