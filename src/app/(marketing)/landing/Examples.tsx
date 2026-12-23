"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { NetworkIcon, NETWORK_NAME } from "@/components/NetworkIcon";
import { Tabs, panelProps } from "./ui";

// Illustrative examples of what the system delivers, per business type.
const EXAMPLES = [
  {
    id: "pizzeria",
    tab: "Pizzería",
    handle: "@pizzeriadonleo",
    gradient: "from-orange-500 via-rose-600 to-crepusculo",
    campaign: "Viernes 2x1",
    hook: "¿Sabías que nuestra masa reposa 48 horas?",
    lines: ["48 horas de reposo", "Horno a 400 °C", "Viernes 2x1 🍕"],
    captions: {
      instagram: "48 horas de reposo para la masa más rica de la zona 🍕 Este viernes, 2x1 en pizzas familiares. Escríbenos por WhatsApp 👇 #pizza #2x1 #viernes",
      tiktok: "POV: tu pizza tiene más paciencia que tú 😅 48 h de reposo. Viernes 2x1 #pizza #foodtok",
      youtube: "Así hacemos la masa de 48 horas #Shorts",
    },
    plan: ["Lun · Reel del proceso", "Mié · Pregunta a clientes", "Vie · Campaña 2x1", "Dom · Story de pedidos"],
  },
  {
    id: "barberia",
    tab: "Barbería",
    handle: "@barberkingstudio",
    gradient: "from-slate-700 via-zinc-800 to-amber-700",
    campaign: "Agenda llena entre semana",
    hook: "El corte que pide todo el mundo en diciembre",
    lines: ["Antes → después", "Fade en 30 min", "Martes −20 %"],
    captions: {
      instagram: "El corte más pedido de diciembre ✂️ Fade limpio en 30 minutos. Martes a jueves −20 %: reserva desde el enlace #barberia #fade",
      tiktok: "Le cambiamos la cara en 30 minutos ✂️ #fade #barbershop",
      youtube: "Fade perfecto en 30 minutos #Shorts",
    },
    plan: ["Mar · Antes y después", "Jue · Tip de cuidado", "Sáb · Detrás de cámara", "Dom · Promo de la semana"],
  },
  {
    id: "tienda",
    tab: "Tienda de ropa",
    handle: "@lunaboutique",
    gradient: "from-brisa via-zafiro to-crepusculo",
    campaign: "Nueva colección",
    hook: "3 outfits con una sola chaqueta",
    lines: ["1 chaqueta", "3 outfits", "Llegó la colección"],
    captions: {
      instagram: "1 chaqueta, 3 outfits ✨ La nueva colección ya está en tienda. Tallas S a XL. Pide la tuya por WhatsApp #moda #outfits",
      tiktok: "Una chaqueta, tres vibes 💫 ¿Cuál eliges? #outfit #moda",
      youtube: "1 chaqueta = 3 outfits #Shorts",
    },
    plan: ["Lun · Lanzamiento", "Mié · Cómo combinarla", "Vie · Clienta real", "Sáb · Últimas tallas"],
  },
] as const;

const NETS = ["instagram", "tiktok", "youtube"] as const;

export function Examples() {
  const [id, setId] = useState<string>(EXAMPLES[0].id);
  const [net, setNet] = useState<(typeof NETS)[number]>("instagram");
  const ex = EXAMPLES.find((e) => e.id === id) ?? EXAMPLES[0];

  return (
    <div>
      <Tabs
        base="ejemplo"
        label="Tipo de negocio"
        items={EXAMPLES.map((e) => ({ id: e.id as string, label: e.tab }))}
        value={id}
        onChange={setId}
        className="flex flex-wrap justify-center gap-2"
        tabClassName={(on) =>
          `press rounded-full px-5 py-2.5 text-sm font-semibold ${on ? "bg-brand text-brand-foreground" : "border border-border bg-surface text-muted hover:border-border-strong hover:text-foreground"}`
        }
      />

      <div {...panelProps("ejemplo", id)} className="mt-10 rounded-3xl">
        <div key={ex.id} className="grid items-center gap-10 lg:grid-cols-[1fr_auto_1fr] lg:gap-14">
          <div data-quiet className="animate-pop text-center lg:text-right">
            <p className="text-muted">Campaña</p>
            <p className="text-3xl font-extrabold tracking-tight sm:text-4xl">{ex.campaign}</p>
            <ul className="mt-6 inline-grid gap-2 text-left">
              {ex.plan.map((p) => {
                const [day, what] = p.split(" · ");
                return (
                  <li key={p} className="press flex gap-3 rounded-xl border border-border bg-surface px-4 py-2.5 hover:-translate-x-1 hover:border-brand">
                    <span className="w-9 font-bold text-brand">{day}</span>
                    {what}
                  </li>
                );
              })}
            </ul>
          </div>

          <div className={`animate-pop relative mx-auto max-lg:order-first h-[480px] w-[250px] overflow-hidden rounded-[40px] border-[6px] border-noche bg-gradient-to-br shadow-lg ${ex.gradient}`}>
            <div className="absolute inset-x-0 top-20 flex flex-col items-center gap-3 px-5 text-center">
              {ex.lines.map((l, i) => (
                <span
                  key={l}
                  className="animate-pop rounded-lg bg-black/60 px-3 py-1.5 text-base font-extrabold text-white"
                  style={{ animationDelay: `${300 + i * 500}ms` }}
                >
                  {l}
                </span>
              ))}
            </div>
            <Play className="absolute inset-x-0 top-[58%] mx-auto size-12 fill-white/80 text-white/80" aria-hidden />
            <div className="absolute inset-x-0 bottom-0 bg-black/60 px-4 pt-3 pb-5 text-left text-xs text-white">
              <p className="font-bold">{ex.handle}</p>
              <p className="line-clamp-2">{ex.hook}</p>
            </div>
          </div>

          <div data-quiet className="animate-pop text-center lg:text-left">
            <p className="text-muted">El texto, según la red</p>
            <div className="mt-3 flex justify-center gap-2 lg:justify-start" role="group" aria-label="Red">
              {NETS.map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={net === n}
                  aria-label={NETWORK_NAME[n]}
                  onClick={() => setNet(n)}
                  className={`press rounded-xl p-1 ring-2 ${net === n ? "ring-brand" : "opacity-55 ring-transparent hover:opacity-100"}`}
                >
                  <NetworkIcon network={n} className="size-10" />
                </button>
              ))}
            </div>
            <p key={net} aria-live="polite" className="animate-pop mt-4 min-h-36 text-lg leading-relaxed">
              {ex.captions[net]}
            </p>
          </div>
        </div>
      </div>
      <p className="mt-6 text-center text-sm text-muted">Negocios ficticios, a modo de ejemplo.</p>
    </div>
  );
}
