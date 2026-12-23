"use client";

import { useState } from "react";
import { impact, visitsFromBudget } from "@/lib/landing";
import { Choice, Slider } from "./ui";

const num = (v: number) => Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const usd = (v: number) => `${v < 0 ? "−" : ""}$${num(Math.abs(v))}`;
const cents = (v: number) => `$${v.toFixed(2).replace(".", ",")}`;

// What the plan would have to move to pay for itself, with the visitor's own
// numbers. The lift is their assumption, never our promise.
export function ImpactCalculator({ price }: { price: number }) {
  const [mode, setMode] = useState<"visitas" | "presupuesto">("visitas");
  const [traffic, setTraffic] = useState(3000);
  const [budget, setBudget] = useState(300);
  const [perVisit, setPerVisit] = useState(0.1);
  const [contactPct, setContactPct] = useState(4);
  const [closePct, setClosePct] = useState(25);
  const [ticket, setTicket] = useState(35);
  const [liftPct, setLiftPct] = useState(20);

  const visits = mode === "visitas" ? traffic : visitsFromBudget(budget, perVisit);
  const r = impact({ visits, contactPct, closePct, ticket, liftPct }, price);
  const top = Math.max(r.extraRevenue, price, 1);
  const pays = r.net >= 0;

  return (
    <div className="grid border-2 border-foreground bg-surface lg:grid-cols-[1.15fr_1fr]">
      <div className="space-y-6 p-5 sm:p-8">
        <Choice
          label="Empiezo por"
          options={[
            { id: "visitas", label: "Mis visitas" },
            { id: "presupuesto", label: "Mi presupuesto de anuncios" },
          ]}
          value={mode}
          onChange={setMode}
        />
        {mode === "visitas" ? (
          <Slider label="Visitas al mes a tus redes o web" value={traffic} min={200} max={20000} step={100} format={num} onChange={setTraffic} />
        ) : (
          <>
            <Slider label="Presupuesto mensual en anuncios" value={budget} min={50} max={3000} step={50} format={usd} onChange={setBudget} />
            <Slider label="Lo que te cuesta cada visita" value={perVisit} min={0.05} max={1} step={0.05} format={cents} onChange={setPerVisit} />
          </>
        )}
        <Slider label="De cada 100 visitas, te escriben" value={contactPct} min={1} max={20} format={String} onChange={setContactPct} />
        <Slider label="De cada 100 que escriben, compran" value={closePct} min={5} max={80} step={5} format={String} onChange={setClosePct} />
        <Slider label="Compra promedio" value={ticket} min={5} max={500} step={5} format={usd} onChange={setTicket} />
        <div className="border-t-2 border-dashed border-border-strong pt-6">
          <Slider label="Si publicar con constancia te trajera un" value={liftPct} min={0} max={100} step={5} format={(v) => `${v} % más`} onChange={setLiftPct} />
        </div>
      </div>

      <div className="flex flex-col justify-between gap-8 border-t-2 border-foreground bg-noche p-5 text-niebla sm:p-8 lg:border-t-0 lg:border-l-2">
        <div>
          <p className="text-sm text-brisa">Ventas extra al mes</p>
          <p className="display text-6xl tabular-nums sm:text-7xl">{usd(r.extraRevenue)}</p>
          <p className="mt-2 text-sm text-niebla/80">
            {num(r.extraSales)} ventas más sobre las {num(r.salesNow)} que haces hoy ({usd(r.revenueNow)}).
          </p>
        </div>

        <div className="space-y-3 text-sm" aria-hidden>
          <Meter label="Ventas extra" value={usd(r.extraRevenue)} pct={(r.extraRevenue / top) * 100} tone="bg-brisa" />
          <Meter label="El plan" value={usd(price)} pct={(price / top) * 100} tone="bg-niebla/50" />
        </div>

        <div aria-live="polite">
          <p className="display text-2xl text-balance sm:text-3xl">
            {pays ? `Vuelven $${r.perDollar.toFixed(1).replace(".", ",")} en ventas por cada $1 del plan.` : `Con estos números el plan aún no se paga: faltan ${usd(-r.net)}.`}
          </p>
          <p className="mt-3 text-niebla/80">
            Con <strong className="text-white">{num(r.breakEvenSales)} {r.breakEvenSales === 1 ? "venta" : "ventas"} extra</strong> al mes cubres los {usd(price)}.
          </p>
          <p className="mt-5 text-xs text-niebla/70">Es una estimación con tus supuestos, en ventas y antes de tus costos. No es una promesa de resultados.</p>
        </div>
      </div>
    </div>
  );
}

function Meter({ label, value, pct, tone }: { label: string; value: string; pct: number; tone: string }) {
  return (
    <div>
      <div className="flex justify-between">
        <span>{label}</span>
        <span className="font-bold tabular-nums">{value}</span>
      </div>
      <div className="mt-1 h-3 bg-white/10">
        <div className={`h-full origin-left transition-transform duration-500 ease-out ${tone}`} style={{ transform: `scaleX(${pct / 100})` }} />
      </div>
    </div>
  );
}
