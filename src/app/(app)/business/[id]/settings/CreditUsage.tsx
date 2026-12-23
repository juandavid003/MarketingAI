import { Clapperboard } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { monthStart } from "@/lib/usage";
import { usageForMonth } from "@/lib/aiUsageServer";
import { creditBalance } from "@/lib/credits";
import { formatCredits, reelsFor } from "@/lib/plan";
import { videoModelChoice } from "@/lib/videoGen";
import {
  VIDEO_AUTO,
  VIDEO_MODELS,
  isVideoAuto,
  recommendVideoModel,
  videoClipCost,
  type SceneForModel,
} from "@/lib/aiCatalog";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardHeader } from "@/components/ui/Card";
import { LinkButton } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { ModelPicker, type ModelOption } from "./ModelPicker";
import { saveVideoModel } from "./video-ai-actions";

// A typical 30 s reel: five 6 s scenes, as automatic mode would see them.
const SAMPLE_REEL: SceneForModel[] = [
  { kind: "action", hasVoice: true },
  { kind: "still", hasVoice: true },
  { kind: "action", hasVoice: false },
  { kind: "still", hasVoice: false },
  { kind: "mixed", hasVoice: true },
];
const SCENE_SECONDS = 6;

// Negocio → Consumo de IA, for clients: where this month's credits went and
// which video model makes the scenes (the one choice that changes how far
// they go).
export async function CreditUsage({ businessId, error }: { businessId: string; error?: string }) {
  const [balance, usage, business] = await Promise.all([
    creditBalance(businessId),
    usageForMonth(businessId, monthStart()),
    prisma.business.findUniqueOrThrow({ where: { id: businessId }, select: { name: true, videoAiModels: true } }),
  ]);
  const features = [...usage.claude.byFeature, ...usage.higgsfield.byFeature].sort((a, b) => b.costUsd - a.costUsd);
  const total = usage.claude.costUsd + usage.higgsfield.costUsd;
  const max = features[0]?.costUsd || 1;
  const choice = videoModelChoice(business.videoAiModels);

  const reel = (pick: (s: SceneForModel) => string) =>
    `Video de 30 s ≈ ${formatCredits(SAMPLE_REEL.reduce((sum, s) => sum + (videoClipCost(pick(s), SCENE_SECONDS) ?? 0), 0))} créditos`;
  const options: ModelOption[] = [
    {
      id: VIDEO_AUTO,
      title: "Automático por escena",
      tagline: "El modelo justo para cada escena",
      description: "Usa el mejor donde hay voz y uno más económico donde se ve igual de bien.",
      quality: 5,
      recommended: true,
      facts: [reel((s) => recommendVideoModel(s).model)],
    },
    ...VIDEO_MODELS.map((m) => ({
      id: m.id,
      title: m.name,
      tagline: m.tagline,
      description: m.bestFor,
      quality: m.quality,
      facts: [reel(() => m.id), `${m.resolution} · ${m.sound ? "con sonido" : "sin sonido"}`],
    })),
  ];

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 md:px-8">
      <PageHeader eyebrow={business.name} title="Consumo de IA" description="En qué se usaron tus créditos este mes. Lo que falla no se cobra." />
      {error && (
        <Notice tone="warning" className="mb-6">
          {error}
        </Notice>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <Card className="flex flex-col">
          <p className="text-sm text-muted">Disponibles</p>
          <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums">{formatCredits(balance.leftUsd)}</p>
          <p className="flex-1 text-sm text-muted">créditos · unos {reelsFor(balance.leftUsd)} videos de 30 s</p>
          <LinkButton href={`/business/${businessId}/billing#creditos`} className="mt-4 self-start">
            Plan y recargas
          </LinkButton>
        </Card>
        <Card>
          <p className="flex justify-between gap-2 font-semibold">
            Usados este mes <span className="tabular-nums">{formatCredits(total)}</span>
          </p>
          {features.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Nada todavía este mes.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {features.map((f) => (
                <li key={f.feature} className="text-sm">
                  <div className="flex justify-between gap-2">
                    <span className="text-muted">
                      {f.label} <span className="text-faint">· {f.calls}</span>
                    </span>
                    <span className="font-semibold tabular-nums">{formatCredits(f.costUsd)}</span>
                  </div>
                  <div className="mt-1 h-1 overflow-hidden rounded-full bg-black/[0.05] dark:bg-white/[0.07]">
                    <div className="brand-gradient h-full rounded-full opacity-70" style={{ width: `${(f.costUsd / max) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader
          icon={Clapperboard}
          title="Modelo de video"
          description="No tienes que tocar nada: el automático equilibra calidad y créditos. Si prefieres otro, se guarda al hacer clic."
        />
        <div className="mt-5">
          <ModelPicker
            action={saveVideoModel.bind(null, businessId)}
            options={options}
            value={isVideoAuto(choice) || !options.some((o) => o.id === choice) ? VIDEO_AUTO : choice}
          />
        </div>
      </Card>
    </main>
  );
}
