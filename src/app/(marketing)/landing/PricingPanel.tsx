import Link from "next/link";
import { ArrowRight, Check, MessagesSquare } from "lucide-react";
import { MODULE_GROUPS } from "@/components/business/modules";
import { CREDIT_PACKS, planParts, planReels } from "@/lib/plan";

// What each module of the app gives, in the order the work goes around.
const INCLUDES: [key: string, points: string[]][] = [
  ["business", ["Perfil con productos, precios y clientes", "Memoria de lo que mejor funciona", "Acceso para tu equipo"]],
  ["opportunities", ["Oportunidades y fechas clave", "Análisis de tu competencia"]],
  ["create", ["Campañas con objetivo", "Guiones y textos para cada red", "Imágenes y videos con IA"]],
  ["distribute", ["Calendario del mes", "Instagram, Facebook, TikTok y YouTube", "Enlaces a WhatsApp que se miden"]],
  ["learn", ["Clics, consultas y ventas", "Qué repetir y qué cambiar", "Asistente que responde tus dudas"]],
];
const MODULES = MODULE_GROUPS.flatMap((g) => g.modules);

// The price and all it includes. What stands out is the system's price; the
// credits come after it, and the total to pay is always next to the button.
export function PricingPanel({ plan, href, signedIn }: { plan: { priceCents: number; creditsUsd: number }; href: string; signedIn: boolean }) {
  const { systemUsd, creditsWorthUsd } = planParts(plan);
  const packs = CREDIT_PACKS.map((p) => `$${p.priceCents / 100}`);

  return (
    <div className="grid overflow-hidden rounded-3xl border border-border-strong bg-surface shadow-lg lg:grid-cols-[22rem_1fr]">
      <div className="brand-gradient flex flex-col gap-6 p-6 text-white sm:p-8">
        <h2>
          <span className="block text-lg font-semibold text-white/85">El sistema completo</span>
          <span className="flex items-end gap-3">
            <span className="text-8xl leading-none font-extrabold tracking-tighter">${systemUsd}</span>
            <span className="pb-2 text-xl font-semibold">al mes</span>
          </span>
        </h2>

        <div className="rounded-2xl bg-white/10 p-4">
          <p className="text-xl font-extrabold">+ ${creditsWorthUsd} en créditos</p>
          <p className="mt-1 text-sm text-white/85">Unos {planReels(plan.creditsUsd)} videos de 30 s cada mes.</p>
          <p className="mt-1 text-sm text-white/85">
            Recargas cuando quieras: {packs.slice(0, -1).join(", ")} o {packs.at(-1)}.
          </p>
        </div>

        <div className="lg:mt-auto">
          <p className="flex items-baseline justify-between border-t border-white/25 pt-4">
            <span>Total al mes, por negocio</span>
            <strong className="text-xl tabular-nums">${plan.priceCents / 100}</strong>
          </p>
          <Link href={href} className="press group mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-white px-6 py-4 text-lg font-bold text-crepusculo hover:bg-brisa">
            {signedIn ? "Ir a mi cuenta" : "Empezar ahora"}
            <ArrowRight className="size-5 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
          </Link>
          <p className="mt-3 text-center text-sm text-white/85">Tarjeta, PayPhone o transferencia. Sin permanencia.</p>
        </div>
      </div>

      <div className="p-6 sm:p-8">
        <h3 className="text-2xl font-extrabold tracking-tight">Todo lo que incluye</h3>
        <ul className="mt-6 grid gap-x-8 gap-y-7 sm:grid-cols-2">
          {INCLUDES.map(([key, points]) => {
            const { label, icon } = MODULES.find((m) => m.key === key)!;
            return <Module key={key} icon={icon} label={label} points={points} />;
          })}
          <Module icon={MessagesSquare} label="Responder" soon points={["Respuestas con información que tú apruebas", "Reservas y seguimiento con permiso"]} />
        </ul>
      </div>
    </div>
  );
}

function Module({ icon: Icon, label, points, soon }: { icon: React.ComponentType<{ className?: string }>; label: string; points: string[]; soon?: boolean }) {
  return (
    <li>
      <p className="flex items-center gap-3 text-lg font-bold">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
          <Icon className="size-5" />
        </span>
        {label}
        {soon && <span className="rounded-md bg-emerald-700 px-2 py-1 text-xs font-bold text-white">Próximamente</span>}
      </p>
      <ul className="mt-3 space-y-1.5 text-sm text-muted">
        {points.map((p) => (
          <li key={p} className="flex gap-2">
            <Check className={`mt-0.5 size-4 shrink-0 ${soon ? "text-faint" : "text-brand"}`} aria-hidden /> {p}
          </li>
        ))}
      </ul>
    </li>
  );
}
