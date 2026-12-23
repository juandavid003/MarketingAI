import { UserPlus, UserRoundCheck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/dal";
import { LEAD_SOURCES, LEAD_STATUSES, ATTRIBUTION_LABEL, leadSourceLabel, type Attribution } from "@/lib/leads";
import { isoDay } from "@/lib/contentPlan";
import { Fold, pillClass } from "@/components/app/views";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Field";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Notice } from "@/components/business/sections";
import { createLead, updateLeadStatus, deleteLead } from "../leads-actions";

const ATTRIBUTION_TONE: Record<Attribution, "success" | "warning" | "neutral"> = {
  high: "success",
  medium: "warning",
  low: "neutral",
};

export default async function LeadsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ status?: string; saved?: string; new?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  await requireBusinessAccess(id);
  const statusFilter = LEAD_STATUSES.some((s) => s.value === sp.status) ? sp.status : undefined;

  const [leads, counts, links, codes, campaigns, pieces] = await Promise.all([
    prisma.lead.findMany({
      where: { businessId: id, ...(statusFilter ? { status: statusFilter } : {}) },
      orderBy: { occurredAt: "desc" },
      take: 200,
      include: {
        trackedLink: { select: { label: true } },
        promoCode: { select: { code: true } },
        campaign: { select: { title: true } },
        contentPiece: { select: { hook: true } },
      },
    }),
    prisma.lead.groupBy({ by: ["status"], where: { businessId: id }, _count: { _all: true } }),
    prisma.trackedLink.findMany({ where: { businessId: id, archived: false }, select: { id: true, label: true, slug: true } }),
    prisma.promoCode.findMany({ where: { businessId: id, active: true }, select: { id: true, code: true } }),
    prisma.campaign.findMany({ where: { businessId: id }, select: { id: true, title: true }, orderBy: { createdAt: "desc" } }),
    prisma.contentPiece.findMany({ where: { businessId: id }, select: { id: true, hook: true }, orderBy: { createdAt: "desc" } }),
  ]);
  const countBy = new Map(counts.map((c) => [c.status, c._count._all]));
  const total = counts.reduce((s, c) => s + c._count._all, 0);

  return (
    <main className="app-page">
      <PageHeader
        title="Consultas"
        description="Las personas interesadas, de dónde vinieron y en qué quedaron."
      />
      {sp.saved === "1" && <Notice tone="success">Consulta guardada.</Notice>}

      <Fold icon={UserPlus} title="Registrar consulta" hint="Alguien te escribió, llamó o visitó." open={total === 0 || sp.new === "1"} className="mt-2">
        <form action={createLead.bind(null, id)} className="grid gap-3 text-sm sm:grid-cols-2">
          <Input name="name" placeholder="Nombre (opcional)" />
          <Input name="contact" placeholder="Teléfono o usuario (opcional)" />
          <label className="block space-y-1">
            <span className="font-medium">¿Por dónde llegó?</span>
            <Select name="source" defaultValue="whatsapp">
              {LEAD_SOURCES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </label>
          <label className="block space-y-1">
            <span className="font-medium">Fecha</span>
            <Input name="occurredAt" type="date" defaultValue={isoDay(new Date())} />
          </label>
          <label className="block space-y-1">
            <span className="font-medium">Enlace rastreable (si vino por uno)</span>
            <Select name="trackedLinkId" defaultValue="">
              <option value="">Ninguno</option>
              {links.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label} (ref: {l.slug})
                </option>
              ))}
            </Select>
          </label>
          <label className="block space-y-1">
            <span className="font-medium">Código promocional usado</span>
            <Select name="promoCodeId" defaultValue="">
              <option value="">Ninguno</option>
              {codes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code}
                </option>
              ))}
            </Select>
          </label>
          <label className="block space-y-1">
            <span className="font-medium">Campaña que mencionó</span>
            <Select name="campaignId" defaultValue="">
              <option value="">No sabe / ninguna</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </Select>
          </label>
          <label className="block space-y-1">
            <span className="font-medium">Contenido que vio</span>
            <Select name="contentPieceId" defaultValue="">
              <option value="">No sabe / ninguno</option>
              {pieces.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.hook.slice(0, 60)}
                </option>
              ))}
            </Select>
          </label>
          <label className="block space-y-1">
            <span className="font-medium">Estado</span>
            <Select name="status" defaultValue="new">
              {LEAD_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </label>
          <label className="block space-y-1">
            <span className="font-medium">Valor de la venta (si compró)</span>
            <Input name="value" inputMode="decimal" placeholder="0" />
          </label>
          <Textarea name="notes" rows={2} placeholder="Notas" className="sm:col-span-2" />
          <div className="sm:col-span-2">
            <Button type="submit">Guardar consulta</Button>
          </div>
        </form>
      </Fold>

      <div className="mt-6 flex flex-wrap gap-1.5">
        <a
          href="?"
          className={pillClass(!statusFilter)}
        >
          Todos ({total})
        </a>
        {LEAD_STATUSES.map((s) => (
          <a
            key={s.value}
            href={`?status=${s.value}`}
            className={pillClass(statusFilter === s.value)}
          >
            {s.label} ({countBy.get(s.value) ?? 0})
          </a>
        ))}
      </div>

      {leads.length === 0 ? (
        <div className="mt-4">
          <EmptyState icon={UserRoundCheck} title="No hay consultas aquí todavía" />
        </div>
      ) : (
        <div className="mt-4 divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
          {leads.map((lead) => {
            const attr = (lead.attribution as Attribution) in ATTRIBUTION_LABEL ? (lead.attribution as Attribution) : "low";
            return (
              <div key={lead.id} className="grid gap-x-6 gap-y-3 px-5 py-4 text-sm xl:grid-cols-[minmax(0,1fr)_auto] xl:items-center">
                <div className="flex items-start gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft font-bold text-brand">
                    {(lead.name || "?").slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {lead.name || "Sin nombre"}
                      {lead.contact && <span className="font-normal text-muted"> · {lead.contact}</span>}{" "}
                      <Badge tone={ATTRIBUTION_TONE[attr]} title={ATTRIBUTION_LABEL[attr].help} className="ml-1 align-middle">
                        Atribución {ATTRIBUTION_LABEL[attr].label.toLowerCase()}
                      </Badge>
                    </p>
                    <p className="text-xs text-muted">
                      {lead.occurredAt.toLocaleDateString("es", { timeZone: "UTC" })} · {leadSourceLabel(lead.source)}
                      {lead.trackedLink && ` · enlace “${lead.trackedLink.label}”`}
                      {lead.promoCode && ` · código ${lead.promoCode.code}`}
                      {lead.campaign && ` · ${lead.campaign.title}`}
                      {lead.contentPiece && ` · “${lead.contentPiece.hook.slice(0, 40)}”`}
                    </p>
                    {lead.notes && <p className="mt-1 text-muted">{lead.notes}</p>}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pl-12 xl:pl-0">
                  <form action={updateLeadStatus.bind(null, id, lead.id)} className="flex flex-wrap items-center gap-2">
                    <Select name="status" aria-label={`Estado de ${lead.name || "esta consulta"}`} defaultValue={lead.status} className="!w-auto py-1">
                      {LEAD_STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </Select>
                    <Input
                      name="value"
                      aria-label="Valor de la venta"
                      inputMode="decimal"
                      placeholder="Valor"
                      defaultValue={lead.value != null ? String(lead.value) : ""}
                      className="!w-28 py-1"
                    />
                    <Button type="submit" size="sm" variant="secondary">
                      Actualizar
                    </Button>
                  </form>
                  <form action={deleteLead.bind(null, id, lead.id)}>
                    <button type="submit" className="text-xs text-faint hover:text-red-600">
                      Eliminar
                    </button>
                  </form>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
