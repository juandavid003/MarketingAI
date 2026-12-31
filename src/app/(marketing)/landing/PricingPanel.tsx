"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, CreditCard, Landmark, MessageCircleReply } from "lucide-react";
import { CREDIT_PACKS, planParts, planReels, reelsFor } from "@/lib/plan";
import { orderFor } from "@/lib/landing";
import { Slider } from "./ui";

const INCLUDED: [string, string][] = [
  ["Plan de cada mes", "Calendario con campañas, fechas clave e ideas para tu negocio."],
  ["Guiones, textos y videos", "Se hacen con tus créditos. Tú revisas y apruebas."],
  ["Publicación en 4 redes", "Instagram, Facebook, TikTok y YouTube Shorts."],
  ["Enlaces a WhatsApp que se miden", "Sabes qué publicación trajo cada consulta."],
  ["Reporte y recomendaciones", "Qué repetir, qué cambiar y qué soltar el mes siguiente."],
];

type Method = "payphone" | "transfer";

// The whole decision in one place. What stands out is the system's price; the
// credits come after it, and the total to pay is always next to the button.
export function PricingPanel({ plan, href, signedIn }: { plan: { priceCents: number; creditsUsd: number }; href: string; signedIn: boolean }) {
  const included = planReels(plan.creditsUsd);
  const [videos, setVideos] = useState(included);
  const [method, setMethod] = useState<Method>("payphone");
  const order = orderFor(videos, plan, CREDIT_PACKS);
  const price = plan.priceCents / 100;
  const total = order.totalCents / 100;
  const extra = total - price;
  const { systemUsd, creditsWorthUsd } = planParts(plan);

  return (
    <div className="brand-gradient grid gap-8 rounded-3xl p-5 text-white shadow-lg sm:p-10 lg:grid-cols-[1fr_1.05fr] lg:gap-12">
      <div className="flex flex-col gap-8">
        <h2>
          <span className="block text-lg font-semibold text-white/85">El sistema completo</span>
          <span className="flex items-end gap-3">
            <span className="text-8xl leading-none font-extrabold tracking-tighter sm:text-9xl">${systemUsd}</span>
            <span className="pb-2 text-xl font-semibold sm:pb-3">al mes</span>
          </span>
        </h2>

        <div aria-live="polite" className="flex items-center gap-4 rounded-2xl bg-white p-4 text-crepusculo shadow-lg sm:p-5">
          <p key={extra} className="animate-pop text-3xl font-extrabold tabular-nums sm:text-4xl">+ ${creditsWorthUsd + extra}</p>
          <p className="text-sm leading-snug text-zafiro">
            <strong className="block text-base text-crepusculo">en créditos para crear</strong>
            unos {order.videos} videos de 30 s
          </p>
        </div>

        <div className="lg:mt-auto">
          <p className="font-bold">Recarga créditos cuando quieras</p>
          <div className="mt-3 mb-6 grid grid-cols-3 gap-2">
            {CREDIT_PACKS.map((p) => {
              const wanted = included + reelsFor(p.creditsUsd);
              const on = order.packs.length === 1 && order.packs[0].count === 1 && order.packs[0].pack.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setVideos(on ? included : wanted)}
                  className={`press rounded-xl border-2 px-2 py-3 text-center ${on ? "border-white bg-white text-crepusculo" : "border-white/30 hover:border-white"}`}
                >
                  <span className="block text-lg font-extrabold tabular-nums">+ ${p.priceCents / 100}</span>
                  <span className="block text-xs">≈ {reelsFor(p.creditsUsd)} videos más</span>
                </button>
              );
            })}
          </div>
          <Slider label="¿Cuántos videos quieres este mes?" value={videos} min={included} max={included + 32} format={String} onChange={setVideos} inverted />
          <p className="mt-3 min-h-10 text-sm text-white/85">
            {order.packs.length === 0
              ? "Vienen con tu plan y se renuevan cada mes."
              : `Sumas ${order.packs.map((p) => `${p.count > 1 ? `${p.count} recargas` : "una recarga"} de $${p.pack.priceCents / 100}`).join(" y ")}, cuando quieras. Lo que recargas no vence.`}
          </p>
        </div>
      </div>

      <div className="rounded-2xl bg-surface p-5 text-foreground sm:p-7">
        <h3 className="text-xl font-extrabold tracking-tight">Todo esto incluye</h3>
        <div className="mt-3 border-t border-border-strong">
          {INCLUDED.map(([t, d], i) => (
            <details key={t} name="incluye" open={i === 0} className="group border-b border-border">
              <summary className="flex cursor-pointer list-none items-center gap-3 py-3 font-semibold transition-colors hover:text-brand">
                <Check className="size-5 shrink-0 text-brand" aria-hidden /> {t}
                <span className="ml-auto text-xl leading-none font-normal text-muted transition-transform duration-300 group-open:rotate-45" aria-hidden>
                  +
                </span>
              </summary>
              <p className="pb-4 pl-8 text-sm text-muted">{d}</p>
            </details>
          ))}
          <p className="flex items-center gap-3 py-3 text-sm">
            <MessageCircleReply className="size-5 shrink-0 text-muted" aria-hidden />
            <span className="flex-1">Respuestas con IA que atienden, reservan y hacen seguimiento</span>
            <span className="shrink-0 rounded-md bg-brand-soft px-2 py-1 text-xs font-bold text-brand">Próximamente</span>
          </p>
        </div>

        <fieldset className="mt-4">
          <legend className="mb-2 text-sm font-semibold">¿Cómo prefieres pagar?</legend>
          <div className="grid grid-cols-2 gap-2">
            <Pay id="payphone" value={method} onChange={setMethod} icon={CreditCard} label="Tarjeta o PayPhone" />
            <Pay id="transfer" value={method} onChange={setMethod} icon={Landmark} label="Transferencia" />
          </div>
          <p aria-live="polite" className="mt-2 text-sm text-muted">
            {method === "payphone" ? "Se activa al instante." : "Se activa cuando confirmamos el depósito."}
          </p>
        </fieldset>

        <dl className="mt-5 space-y-1 border-t border-border-strong pt-4 text-sm tabular-nums">
          <Row label="Sistema" value={systemUsd} />
          <Row label="Créditos incluidos" value={creditsWorthUsd} />
          {extra > 0 && <Row label="Recarga, solo este mes" value={extra} />}
          <div className="flex justify-between text-base font-bold">
            <dt>{extra > 0 ? "Total este mes" : "Total al mes, por negocio"}</dt>
            <dd>${total}</dd>
          </div>
        </dl>

        <Link
          href={href}
          className="press brand-gradient group mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-6 py-4 text-lg font-bold text-white hover:shadow-md"
        >
          {signedIn ? "Ir a mi cuenta" : "Empezar ahora"}
          <ArrowRight className="size-5 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
        </Link>
        <p className="mt-3 text-center text-sm text-muted">
          {signedIn ? "Pagas desde “Plan y créditos” de tu negocio." : "Creas tu cuenta, registras tu negocio y pagas. Sin permanencia."}
        </p>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between text-muted">
      <dt>{label}</dt>
      <dd>${value}</dd>
    </div>
  );
}

function Pay({
  id,
  value,
  onChange,
  icon: Icon,
  label,
}: {
  id: Method;
  value: Method;
  onChange: (m: Method) => void;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
}) {
  return (
    <label className="press flex cursor-pointer flex-col gap-2 rounded-xl border-2 border-border-strong p-3 text-sm font-semibold hover:border-foreground has-checked:border-brand has-checked:bg-brand-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand">
      <input type="radio" name="metodo" value={id} checked={value === id} onChange={() => onChange(id)} className="sr-only" />
      <Icon className="size-5 text-brand" />
      {label}
    </label>
  );
}
