"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { NetworkIcon, NETWORK_NAME } from "@/components/NetworkIcon";
import { REEL_USD, formatCredits } from "@/lib/plan";
import { CASES, TYPE_LABEL, type CampaignType, type Case } from "./campaigns";
import { Choice } from "./ui";
import { TypeReel } from "./TypeReel";

type Industry = Case["industry"] | "todas";
const INDUSTRIES: { id: Industry; label: string }[] = [
  { id: "todas", label: "Todas" },
  ...[...new Set(CASES.map((c) => c.industry))].map((i) => ({ id: i, label: i })),
];
const TYPES: { id: CampaignType | "todas"; label: string }[] = [
  { id: "todas", label: "Todas" },
  ...(Object.keys(TYPE_LABEL) as CampaignType[]).map((id) => ({ id, label: TYPE_LABEL[id] })),
];

// An index of campaigns: filter, open one, watch its reel.
export function Cases() {
  const [industry, setIndustry] = useState<Industry>("todas");
  const [type, setType] = useState<CampaignType | "todas">("todas");
  const [open, setOpen] = useState<string | null>(CASES[0].id);
  const shown = CASES.filter((c) => (industry === "todas" || c.industry === industry) && (type === "todas" || c.type === type));

  return (
    <div>
      <div className="flex flex-wrap gap-x-10 gap-y-5">
        <Choice label="Tipo de negocio" options={INDUSTRIES} value={industry} onChange={setIndustry} />
        <Choice label="Objetivo" options={TYPES} value={type} onChange={setType} />
      </div>
      <p aria-live="polite" className="mt-6 text-sm text-muted">
        {shown.length === 1 ? "1 campaña" : `${shown.length} campañas`}
      </p>

      {shown.length === 0 ? (
        <div className="mt-3 border-y-2 border-foreground py-12 text-center">
          <p className="display text-2xl">Esa combinación aún no tiene ejemplo.</p>
          <button
            type="button"
            onClick={() => {
              setIndustry("todas");
              setType("todas");
            }}
            className="press mt-4 font-semibold text-brand underline underline-offset-4"
          >
            Ver todas las campañas
          </button>
        </div>
      ) : (
        <ul className="mt-3 border-t-2 border-foreground">
          {shown.map((c) => (
            <Row key={c.id} c={c} open={open === c.id} onToggle={() => setOpen(open === c.id ? null : c.id)} />
          ))}
        </ul>
      )}
    </div>
  );
}

function Row({ c, open, onToggle }: { c: Case; open: boolean; onToggle: () => void }) {
  return (
    <li className="animate-pop border-b-2 border-foreground">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`case-${c.id}`}
          onClick={onToggle}
          className="group flex w-full items-center gap-4 py-5 text-left transition-[padding,background-color] duration-300 ease-out hover:bg-brand-soft hover:px-4 active:bg-highlight/40"
        >
          <span className="min-w-0 flex-1">
            <span className="display block text-2xl sm:text-4xl">{c.campaign}</span>
            <span className="mt-1 block text-sm text-muted">
              {c.business}, {TYPE_LABEL[c.type].toLowerCase()}
            </span>
          </span>
          <span className="hidden gap-1 sm:flex">
            {c.networks.map((n) => (
              <NetworkIcon key={n} network={n} className="size-7" />
            ))}
          </span>
          <Plus className={`size-7 shrink-0 transition-transform duration-300 ease-out ${open ? "rotate-45" : "group-hover:rotate-90"}`} aria-hidden />
        </button>
      </h3>
      <div id={`case-${c.id}`} className="fold" data-open={open} inert={!open}>
        <div>
          {open && (
            <div className="grid gap-8 pt-2 pb-8 sm:grid-cols-[220px_1fr] sm:gap-12">
              <TypeReel scenes={c.scenes} handle={c.handle} caption={c.caption} className="aspect-[9/16] w-[220px] rounded-2xl max-sm:mx-auto" />
              <div className="flex flex-col justify-center gap-8">
                <dl className="grid grid-cols-3 gap-4">
                  <Metric label="videos" value={String(c.videos)} />
                  <Metric label="publicaciones" value={String(c.posts)} />
                  <Metric label="créditos aprox." value={formatCredits(c.videos * REEL_USD)} />
                </dl>
                <div>
                  <p className="text-sm text-muted">Una semana de la campaña</p>
                  <ol className="mt-2 divide-y divide-border border-y border-border">
                    {c.week.map((w) => (
                      <li key={w} className="py-2.5 font-semibold">
                        {w}
                      </li>
                    ))}
                  </ol>
                </div>
                <p className="sr-only">Redes: {c.networks.map((n) => NETWORK_NAME[n]).join(", ")}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse justify-end">
      <dt className="text-xs text-muted sm:text-sm">{label}</dt>
      <dd className="display text-4xl tabular-nums sm:text-5xl">{value}</dd>
    </div>
  );
}
