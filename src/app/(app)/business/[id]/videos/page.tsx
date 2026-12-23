import { Clapperboard, Upload } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/dal";
import { fileUrl } from "@/lib/storage";
import { VideoTile } from "@/components/app/views";
import { LinkButton } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { currentUsage } from "@/lib/usageServer";
import { usageLimits, formatBytes, ORIGINAL_RETENTION_DAYS } from "@/lib/usage";

const STATUS: Record<string, { label: string; tone: "success" | "warning" | "danger" | "neutral" }> = {
  ready: { label: "Listo", tone: "success" },
  error: { label: "Error", tone: "danger" },
};

export default async function VideosPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireBusinessAccess(id);
  const [videos, usage] = await Promise.all([
    prisma.videoAsset.findMany({
      where: { businessId: id },
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { versions: true } },
        versions: { where: { thumbnailPath: { not: null } }, select: { thumbnailPath: true }, take: 1 },
      },
    }),
    currentUsage(id),
  ]);
  const limits = usageLimits();

  return (
    <main className="app-page">
      <PageHeader
        title="Videos"
        description="Los que armaste desde tus guiones y los que subiste para editar."
        actions={
          <LinkButton href={`/business/${id}/videos/upload`} variant="secondary">
            <Upload className="size-4" /> Subir video para editar
          </LinkButton>
        }
      />
      {videos.length === 0 ? (
        <EmptyState icon={Clapperboard} title="Todavía no hay videos" />
      ) : (
        <ul className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-4">
          {videos.map((video) => {
            const status = STATUS[video.status] ?? { label: "Procesando", tone: "warning" as const };
            const thumb = video.versions[0]?.thumbnailPath;
            return (
              <li key={video.id}>
                <VideoTile
                  title={video.originalFilename.replace(/\.\w{2,4}$/, "")}
                  meta={video.variantCode ? `Creativo ${video.variantCode}` : video.contentPieceId ? "Desde guion" : "Subido"}
                  status={status.label}
                  tone={status.tone}
                  thumb={thumb ? fileUrl(thumb) : null}
                  href={`/business/${id}/videos/${video.id}`}
                />
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-6 text-sm text-muted">
        Este mes: {usage.videoMinutes} de {limits.videoMinutesPerMonth} min de video y {formatBytes(usage.storageBytes)} de{" "}
        {formatBytes(limits.storageBytes)} de espacio. Los originales que subes se borran a los {ORIGINAL_RETENTION_DAYS} días; las
        versiones editadas se conservan.
      </p>
    </main>
  );
}
