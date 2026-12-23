import Link from "next/link";
import { PenLine } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/dal";
import { aiAvailable } from "@/lib/credits";
import { purposeLabel } from "@/lib/contentAi";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Fold, ScriptRow } from "@/components/app/views";
import { Notice, PieceBriefForm } from "@/components/business/sections";

const SOURCE_LABEL: Record<string, string> = {
  brief: "Encargo",
  campaign: "Campaña",
  competitor_idea: "Idea de la competencia",
};

// Copywriter: every script (hook, scenes, description, CTAs) of this business.
export default async function CopywriterPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; new?: string }>;
}) {
  const { id } = await params;
  const { error, new: isNew } = await searchParams;
  await requireBusinessAccess(id);

  const pieces = await prisma.contentPiece.findMany({
    where: { businessId: id },
    orderBy: { createdAt: "desc" },
    include: {
      takes: { where: { slot: "main" }, select: { status: true } },
      _count: { select: { videoAssets: { where: { variantCode: null } } } },
    },
  });

  return (
    <main className="app-page">
      <PageHeader
        title="Guiones"
        description="Qué decir, qué mostrar y cómo grabarlo, escena por escena."
      />
      {error && <Notice tone="danger">{error}</Notice>}

      <Fold icon={PenLine} title="Nuevo guion" hint="Cuenta la idea y Claude lo escribe completo." open={pieces.length === 0 || isNew === "1"}>
        <PieceBriefForm businessId={id} aiConfigured={await aiAvailable(id)} />
        <p className="mt-3 text-sm text-muted">
          También puedes crearlo desde una campaña o desde una{" "}
          <Link href={`/business/${id}/ideas`} className="font-semibold text-brand hover:underline">
            oportunidad
          </Link>
          .
        </p>
      </Fold>

      <h2 className="mt-8 text-xl font-extrabold tracking-tight">Tus guiones</h2>
      {pieces.length === 0 ? (
        <div className="mt-3">
          <EmptyState icon={PenLine} title="Todavía no tienes guiones" />
        </div>
      ) : (
        <ul className="mt-3 divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
          {pieces.map((piece) => {
            const content = safeScenes(piece.content);
            const ready = piece.takes.filter((t) => t.status === "ready").length;
            const status =
              piece._count.videoAssets > 0
                ? { label: "Video armado", tone: "success" as const }
                : ready > 0
                  ? { label: `${ready}/${content} tomas`, tone: "warning" as const }
                  : { label: "Por grabar", tone: "neutral" as const };
            return (
              <li key={piece.id}>
                <ScriptRow
                  hook={piece.hook}
                  meta={`${purposeLabel(piece.purpose)} · ${piece.format} · ${SOURCE_LABEL[piece.sourceType] ?? piece.sourceType}`}
                  status={status.label}
                  tone={status.tone}
                  href={`/business/${id}/pieces/${piece.id}`}
                />
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

function safeScenes(raw: string): number {
  try {
    return (JSON.parse(raw) as { escenas?: unknown[] }).escenas?.length ?? 0;
  } catch {
    return 0;
  }
}
