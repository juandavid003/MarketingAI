import { notFound } from "next/navigation";
import Link from "next/link";
import { ExternalLink, Clapperboard, Loader2, Film, Sparkles } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/dal";
import {
  purposeLabel,
  recordingStatus,
  FULL_TAKE_SCENE,
  FULL_TAKE_SLOT,
  type GeneratedContentPiece,
} from "@/lib/contentAi";
import { parsePlatformCopy, COPY_PLATFORMS, copyPlatformsFor } from "@/lib/platformCopy";
import { copyForPlatforms, copyText } from "@/lib/platformAdapt";
import { parseReview } from "@/lib/takeReview";
import { isTakeStalled } from "@/lib/jobs/processTake";
import { isAssemblyStalled } from "@/lib/jobs/assemblePiece";
import { AutoRefresh } from "@/components/AutoRefresh";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { assemblePiece, deletePiece, generatePieceCopy } from "../../content-actions";
import { TakeUploadForm } from "./TakeUploadForm";
import { TakeDetails } from "./TakeDetails";
import { AiTakeForm } from "./AiTakeForm";
import { GenerateAllForm } from "./GenerateAllForm";
import { getVideoProvider, sceneVideoPrompt, videoModelChoice } from "@/lib/videoGen";
import { availableVideoProviderIds } from "@/lib/videoGen/credentials";
import { recommendSceneModel } from "@/lib/videoGen/recommend";
import { VIDEO_MODELS, isVideoAuto, typicalClaudeCost, videoClipCost, videoModelName } from "@/lib/aiCatalog";
import { CostChip } from "@/components/ui/CostChip";
import { Notice } from "@/components/ui/Notice";

type SourceRef = { permalink: string | null; competitor: string; why: string };

export default async function ContentPiecePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; pieceId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id, pieceId } = await params;
  const { error } = await searchParams;
  const { business } = await requireBusinessAccess(id);

  const piece = await prisma.contentPiece.findFirst({
    where: { id: pieceId, businessId: id },
    include: {
      takes: true,
      videoAssets: { where: { variantCode: null }, orderBy: { createdAt: "desc" }, include: { versions: true } },
    },
  });
  if (!piece) notFound();

  let content: GeneratedContentPiece;
  try {
    content = JSON.parse(piece.content) as GeneratedContentPiece;
  } catch {
    notFound();
  }
  const refs: SourceRef[] = piece.sourceRefs ? (JSON.parse(piece.sourceRefs) as SourceRef[]) : [];
  const mainTakes = piece.takes.filter((t) => t.slot === "main");
  const takeByScene = new Map(mainTakes.map((t) => [t.sceneNumber, t]));

  const readyCount = content.escenas.filter((s) => takeByScene.get(s.numero)?.status === "ready").length;
  const allReady = readyCount === content.escenas.length;
  const fullTake = piece.takes.find((t) => t.slot === FULL_TAKE_SLOT) ?? null;
  const recorded = recordingStatus(content, piece.takes);
  const platformCopy = parsePlatformCopy(piece.platformCopy);
  const rerecordCount = mainTakes.filter((t) => parseReview(t.review)?.verdict === "rerecord").length;
  const assemblyStalled = isAssemblyStalled(piece);
  const assembling = piece.assemblyStatus === "assembling" && !assemblyStalled;
  const takesProcessing = piece.takes.some(
    (t) => ["generating", "uploaded", "processing"].includes(t.status) && !isTakeStalled(t)
  );
  // AI video on Higgsfield: per scene, the model recommended for what it
  // shows (lib/aiCatalog.ts) and what each one would cost for its length.
  const higgsfield = getVideoProvider("higgsfield")!;
  const hasVideoAi = availableVideoProviderIds(business).includes("higgsfield");
  const savedChoice = videoModelChoice(business.videoAiModels);
  const textAi = business.aiApiKeyEncrypted ? "Claude" : null;
  const sceneSeconds = (scene: (typeof content.escenas)[number], model: string) =>
    higgsfield.clampDuration(scene.duracionSegundos, model);
  const sceneCost = (scene: (typeof content.escenas)[number], model: string) =>
    videoClipCost(model, sceneSeconds(scene, model));
  const catalogIds = VIDEO_MODELS.map((m) => m.id);
  const aiChoicesFor = (scene: (typeof content.escenas)[number]) => {
    const rec = recommendSceneModel(scene);
    const ids = !isVideoAuto(savedChoice) && !catalogIds.includes(savedChoice) ? [savedChoice, ...catalogIds] : catalogIds;
    return {
      kind: rec.kind,
      reason: rec.reason,
      defaultModel: isVideoAuto(savedChoice) ? rec.model : savedChoice,
      models: ids.map((mid) => {
        const info = VIDEO_MODELS.find((m) => m.id === mid);
        return {
          id: mid,
          name: info?.name ?? videoModelName(mid),
          tagline: info?.tagline ?? "tu modelo",
          costUsd: sceneCost(scene, mid),
          recommended: mid === rec.model,
        };
      }),
    };
  };

  // "Generar todo con IA": scenes without a usable take, and the total per
  // option — automatic picks the right model scene by scene.
  const missingScenes = content.escenas.filter((s) => {
    const t = takeByScene.get(s.numero);
    return !t || t.status === "error" || isTakeStalled(t);
  });
  const missingCount = missingScenes.length;
  const costScenes = missingScenes.length > 0 ? missingScenes : content.escenas;
  const autoPicks = costScenes.map((s) => recommendSceneModel(s).model);
  const autoTotal = costScenes.reduce((sum, s, i) => sum + (sceneCost(s, autoPicks[i]) ?? 0), 0);
  const pickCounts = new Map<string, number>();
  for (const m of autoPicks) pickCounts.set(m, (pickCounts.get(m) ?? 0) + 1);
  const wholeOptions = [
    {
      id: "auto",
      label: "Automático por escena (recomendado)",
      totalUsd: autoTotal,
      detail: `El modelo justo para cada escena: ${[...pickCounts.entries()]
        .map(([m, n]) => `${n} con ${videoModelName(m)}`)
        .join(", ")}. Seedance solo donde hay voz, Kling donde basta.`,
    },
    ...VIDEO_MODELS.map((m) => ({
      id: m.id,
      label: `Todas con ${m.name}`,
      totalUsd: costScenes.reduce((sum, s) => sum + (sceneCost(s, m.id) ?? 0), 0),
      detail: m.bestFor,
    })),
  ];
  const promptCost = typicalClaudeCost(business.aiModel, "scene_prompt") * costScenes.length;

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      {(assembling || takesProcessing) && <AutoRefresh />}
      <PageHeader
        backHref={`/business/${id}/copywriter`}
        backLabel="Volver a Guiones"
        eyebrow={`${purposeLabel(content.proposito)} · ${content.formato} · ~${Math.round(content.duracionTotalSegundos)} s`}
        title={`“${content.hook}”`}
        description={piece.sourceSummary}
      />

      {error && (
        <Notice tone="danger" className="mb-4">
          {error}
        </Notice>
      )}

      {refs.length > 0 && (
        <Card className="mb-6 p-4">
          <p className="text-sm font-medium">Inspirada en publicaciones reales de la competencia</p>
          <ul className="mt-2 space-y-1 text-sm text-muted">
            {refs.map((r, i) => (
              <li key={i}>
                {r.permalink ? (
                  <a
                    href={r.permalink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-brand hover:underline"
                  >
                    {r.competitor} <ExternalLink className="size-3" />
                  </a>
                ) : (
                  r.competitor
                )}
              </li>
            ))}
          </ul>
          {refs[0]?.why && <p className="mt-2 text-sm text-muted">{refs[0].why}</p>}
        </Card>
      )}

      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold">Guion escena por escena</h2>
          <p className="text-sm text-muted">
            {readyCount}/{content.escenas.length} tomas listas
          </p>
        </div>
        <p className="mt-1 text-sm text-muted">
          Graba cada escena como un video separado con el celular en vertical y súbela aquí, o genera con IA
          las que no puedas grabar. Revisamos cada toma y te avisamos si conviene volver a grabarla.
        </p>

        <Card className="mt-4 p-4">
          <p className="flex items-center gap-1.5 font-medium">
            <Sparkles className="size-4 text-brand" /> Generar el video completo con IA
          </p>
          <p className="mt-1 mb-3 text-sm text-muted">
            Sin grabar nada: {textAi ?? "la IA de texto"} describe cada escena y la IA de video la genera con la voz del
            guion. Luego se arma como siempre, con subtítulos, hook y logo.
          </p>
          <GenerateAllForm
            businessId={id}
            pieceId={pieceId}
            available={hasVideoAi}
            options={wholeOptions}
            defaultModel={isVideoAuto(savedChoice) || !wholeOptions.some((o) => o.id === savedChoice) ? "auto" : savedChoice}
            textAi={textAi}
            sceneCount={content.escenas.length}
            missingCount={missingCount}
            promptCostUsd={promptCost}
          />
        </Card>

        <div className="mt-4 space-y-4">
          {content.escenas.map((scene) => {
            const take = takeByScene.get(scene.numero);
            return (
              <Card key={scene.numero} className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium">Escena {scene.numero}</p>
                  <span className="text-xs text-faint">~{scene.duracionSegundos} s</span>
                </div>
                <dl className="mt-2 space-y-1.5 text-sm">
                  <Row label="Qué mostrar" value={scene.queMostrar} />
                  <Row label="Qué decir" value={scene.queDecir ? `“${scene.queDecir}”` : "Sin diálogo"} />
                  {scene.textoPantalla && <Row label="Texto en pantalla" value={scene.textoPantalla} />}
                  <Row label="Cómo grabarlo" value={scene.comoGrabar} />
                </dl>

                <div className="mt-4 space-y-3 border-t border-border pt-3">
                  {take && <TakeDetails businessId={id} pieceId={pieceId} take={take} label="esta escena" />}
                  <TakeUploadForm businessId={id} pieceId={pieceId} sceneNumber={scene.numero} hasTake={!!take} />
                  <AiTakeForm
                    businessId={id}
                    pieceId={pieceId}
                    sceneNumber={scene.numero}
                    hasTake={!!take}
                    textAi={textAi}
                    available={hasVideoAi}
                    {...aiChoicesFor(scene)}
                    defaultVisual={take?.source === "ai" && take.aiPrompt ? take.aiPrompt : sceneVideoPrompt(scene, business).visual}
                    defaultNarration={take?.source === "ai" && take.aiNarration != null ? take.aiNarration : scene.queDecir}
                  />
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      <section className="mt-6">
        <Card className="p-4">
          <p className="font-medium">¿Lo grabaste todo de una vez?</p>
          <p className="mt-1 text-sm text-muted">
            Sube el video completo en lugar de las escenas: quitamos los silencios, ponemos subtítulos, el hook al
            inicio y la llamada a la acción al final, en 9:16 y 4:5. También sirve para los creativos del distribuidor.
          </p>
          <div className="mt-3 space-y-3">
            {fullTake && <TakeDetails businessId={id} pieceId={pieceId} take={fullTake} label="este video" />}
            <TakeUploadForm
              businessId={id}
              pieceId={pieceId}
              sceneNumber={FULL_TAKE_SCENE}
              slot={FULL_TAKE_SLOT}
              hasTake={!!fullTake}
            />
          </div>
        </Card>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold">Video final</h2>
        <Card className="mt-3 space-y-3 p-4">
          {assembling ? (
            <p className="flex items-center gap-2 text-sm">
              <Loader2 className="size-4 animate-spin" /> Armando el video: uniendo escenas, quitando
              silencios y poniendo subtítulos. Puede tardar unos minutos; puedes salir de esta página.
            </p>
          ) : (
            <>
              <p className="text-sm text-muted">
                Unimos las escenas en orden, quitamos los silencios, agregamos subtítulos y el texto
                en pantalla con el color de tu marca, y generamos versiones 9:16 y 4:5.
              </p>
              {piece.assemblyStatus === "error" && piece.assemblyError && (
                <p className="text-sm text-red-700 dark:text-red-400">No se pudo armar: {piece.assemblyError}</p>
              )}
              {assemblyStalled && <p className="text-sm text-muted">El armado anterior se interrumpió.</p>}
              {rerecordCount > 0 && allReady && (
                <p className="text-sm text-amber-800 dark:text-amber-300">
                  {rerecordCount === 1 ? "Una escena tiene" : `${rerecordCount} escenas tienen`} aviso para
                  volver a grabar. Puedes armar igual o reemplazar esas tomas primero.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <form action={assemblePiece.bind(null, id, pieceId, "scenes")}>
                  <Button type="submit" disabled={!allReady}>
                    <Film className="size-4" />
                    {piece.videoAssets.length > 0 ? "Volver a armar desde las escenas" : "Armar desde las escenas"}
                  </Button>
                </form>
                {recorded.fullReady && (
                  <form action={assemblePiece.bind(null, id, pieceId, "full")}>
                    <Button type="submit" variant={allReady ? "secondary" : "primary"}>
                      <Film className="size-4" /> Editar el video completo
                    </Button>
                  </form>
                )}
              </div>
              {!allReady && !recorded.fullReady && (
                <p className="text-xs text-muted">
                  Disponible cuando todas las escenas tengan su toma lista, o cuando subas el video completo.
                </p>
              )}
            </>
          )}

          {piece.videoAssets.length > 0 && (
            <ul className="divide-y divide-border border-t border-border">
              {piece.videoAssets.map((video) => (
                <li key={video.id}>
                  <Link
                    href={`/business/${id}/videos/${video.id}`}
                    className="flex items-center justify-between gap-2 py-3 text-sm hover:text-brand"
                  >
                    <span className="flex items-center gap-2 font-medium">
                      <Clapperboard className="size-4" />
                      {video.originalFilename.split(" — ")[0]} · {video.versions.length} versiones
                    </span>
                    <span className="text-muted">{video.createdAt.toLocaleString("es")}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      <section className="mt-10">
        <Link
          href={`/business/${id}/pieces/${pieceId}/creatives`}
          className="block rounded-lg border border-brand/40 bg-brand-soft p-4 hover:border-brand"
        >
          <p className="flex items-center gap-2 font-semibold text-brand">
            <Sparkles className="size-4" /> Distribución: un video, varios creativos →
          </p>
          <p className="mt-1 text-sm text-muted">
            {piece.strategy
              ? "Ver el plan de publicación, los hooks y CTAs alternativos y los resultados de cada creativo."
              : "Prueba distintos hooks y llamadas a la acción con este mismo video y recibe un calendario por red para saber cuál funciona mejor."}
          </p>
        </Link>
      </section>

      <section className="mt-10" id="textos">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Texto para publicar en cada red</h2>
            <p className="mt-1 max-w-xl text-sm text-muted">
              {platformCopy.length > 0
                ? "Claude los escribió para cada red. Al publicar se usan solos, sin volver a gastar."
                : "Ya están adaptados a cada red a partir del guion, sin costo de IA. Si quieres, Claude los pule en una sola llamada."}
            </p>
          </div>
          <form action={generatePieceCopy.bind(null, id, pieceId)} className="flex items-center gap-2">
            <Button type="submit" size="sm" variant="secondary">
              <Sparkles className="size-4" /> {platformCopy.length > 0 ? "Reescribir con Claude" : "Pulir con Claude"}
            </Button>
            {textAi && <CostChip usd={typicalClaudeCost(business.aiModel, "copy")} provider="Claude" />}
          </form>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {copyForPlatforms(
            { title: content.titulo, hook: content.hook, description: content.descripcion, cta: content.ctas[0], hashtags: content.hashtags },
            platformCopy,
            copyPlatformsFor(business.mainPlatforms)
          ).map((c) => (
            <Card key={c.plataforma} className="space-y-2 p-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium">{COPY_PLATFORMS[c.plataforma]?.label ?? c.plataforma}</p>
                <span className="text-xs text-faint">{c.source === "claude" ? "Escrito por Claude" : "Adaptado · sin costo"}</span>
              </div>
              {c.titulo && (
                <p>
                  <span className="text-muted">Título: </span>
                  <span className="select-all font-medium">{c.titulo}</span>
                </p>
              )}
              <p className="select-all whitespace-pre-line rounded-lg bg-background p-3">{copyText(c)}</p>
              {c.nota && <p className="text-xs text-muted">{c.nota}</p>}
            </Card>
          ))}
        </div>
        <Card className="mt-3 space-y-4 p-4 text-sm">
          <div>
            <p className="font-medium text-muted">Descripción</p>
            <p className="mt-1 whitespace-pre-line">{content.descripcion}</p>
          </div>
          {content.ctas.length > 0 && (
            <div>
              <p className="font-medium text-muted">Llamadas a la acción</p>
              <ul className="mt-1 list-disc pl-5">
                {content.ctas.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
          )}
          {content.hashtags.length > 0 && (
            <div>
              <p className="font-medium text-muted">Hashtags</p>
              <p className="mt-1 text-brand">{content.hashtags.join(" ")}</p>
            </div>
          )}
        </Card>
      </section>

      <div className="mt-10 border-t border-border pt-6">
        <form action={deletePiece.bind(null, id, pieceId)}>
          <Button type="submit" variant="destructive" size="sm">
            Eliminar este guion y sus tomas
          </Button>
        </form>
        <p className="mt-2 text-xs text-faint">
          Generado con {piece.provider} ({piece.model}). Los videos ya armados no se borran.
        </p>
      </div>
    </main>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="inline font-medium">{label}: </dt>
      <dd className="inline text-muted">{value}</dd>
    </div>
  );
}
