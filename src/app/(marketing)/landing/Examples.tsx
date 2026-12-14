"use client";

import { useState } from "react";
import { Play, Target, Lightbulb, CalendarDays } from "lucide-react";
import { NetworkIcon, type Network } from "@/components/NetworkIcon";

// Illustrative examples of what the system delivers, per business type.
const EXAMPLES = [
  {
    id: "pizzeria",
    tab: "Pizzería",
    handle: "@pizzeriadonleo",
    gradient: "from-orange-500 via-rose-600 to-fuchsia-700",
    campaign: "Viernes 2x1",
    goal: "Llenar los pedidos del viernes por WhatsApp",
    hook: "¿Sabías que nuestra masa reposa 48 horas?",
    lines: ["48 horas de reposo", "Horno a 400 °C", "Viernes 2x1 🍕"],
    script: ["Gancho: la masa reposando en cámara lenta", "Proceso: estirado, horno, queso fundiéndose", "Cierre: “Este viernes 2x1. Escríbenos”"],
    captions: {
      instagram: "48 horas de reposo para la masa más rica de la zona 🍕 Este viernes, 2x1 en pizzas familiares. Escríbenos por WhatsApp 👇 #pizza #2x1 #viernes",
      tiktok: "POV: tu pizza tiene más paciencia que tú 😅 48 h de reposo. Viernes 2x1 #pizza #foodtok",
      youtube: "Así hacemos la masa de 48 horas #Shorts",
    },
    plan: ["Lun · Reel del proceso", "Mié · Testimonio de cliente", "Vie · Campaña 2x1", "Dom · Story de pedidos"],
  },
  {
    id: "barberia",
    tab: "Barbería",
    handle: "@barberkingstudio",
    gradient: "from-slate-700 via-zinc-800 to-amber-700",
    campaign: "Agenda llena entre semana",
    goal: "Reservas de martes a jueves",
    hook: "El corte que pide todo el mundo en diciembre",
    lines: ["Antes → después", "Fade en 30 min", "Martes −20 %"],
    script: ["Gancho: antes y después en 2 segundos", "Proceso: fade a máquina con detalle", "Cierre: “Martes a jueves −20 %. Reserva”"],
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
    gradient: "from-pink-500 via-purple-600 to-indigo-700",
    campaign: "Nueva colección",
    goal: "Visitas a la tienda y ventas por WhatsApp",
    hook: "3 outfits con una sola chaqueta",
    lines: ["1 chaqueta", "3 outfits", "Llegó la colección"],
    script: ["Gancho: misma chaqueta, 3 looks en transición", "Detalle: texturas y tallas disponibles", "Cierre: “Pídela por WhatsApp”"],
    captions: {
      instagram: "1 chaqueta, 3 outfits ✨ La nueva colección ya está en tienda. Tallas S a XL. Pide la tuya por WhatsApp #moda #outfits",
      tiktok: "Una chaqueta, tres vibes 💫 ¿Cuál eliges? #outfit #moda",
      youtube: "1 chaqueta = 3 outfits #Shorts",
    },
    plan: ["Lun · Lanzamiento", "Mié · Cómo combinarla", "Vie · Clienta real", "Sáb · Últimas tallas"],
  },
] as const;

export function Examples() {
  const [active, setActive] = useState(0);
  const [net, setNet] = useState<"instagram" | "tiktok" | "youtube">("instagram");
  const ex = EXAMPLES[active];

  return (
    <div>
      <div className="flex flex-wrap justify-center gap-2" role="tablist">
        {EXAMPLES.map((e, i) => (
          <button
            key={e.id}
            type="button"
            role="tab"
            aria-selected={i === active}
            onClick={() => setActive(i)}
            className={`rounded-full px-4 py-2 text-sm font-medium transition-all ${
              i === active ? "brand-gradient text-white shadow-md" : "border border-border bg-surface text-muted hover:text-foreground"
            }`}
          >
            {e.tab}
          </button>
        ))}
      </div>

      <div key={ex.id} className="mt-10 grid items-center gap-10 lg:grid-cols-[auto_1fr]">
        {/* Phone */}
        <div className="animate-pop mx-auto">
          <div className={`relative h-[480px] w-[250px] overflow-hidden rounded-[40px] border-[6px] border-neutral-900 bg-gradient-to-br shadow-2xl dark:border-neutral-700 ${ex.gradient}`}>
            <div className="absolute inset-x-0 top-0 mx-auto mt-2 h-5 w-24 rounded-full bg-black/70" />
            <div className="shimmer absolute inset-0 opacity-20" />
            <div className="absolute inset-x-0 top-20 flex flex-col items-center gap-3 px-5 text-center">
              {ex.lines.map((l, i) => (
                <span
                  key={l}
                  className="animate-pop rounded-lg bg-black/45 px-3 py-1.5 text-base font-extrabold text-white backdrop-blur-sm"
                  style={{ animationDelay: `${300 + i * 700}ms` }}
                >
                  {l}
                </span>
              ))}
            </div>
            <Play className="absolute inset-0 m-auto size-12 fill-white/70 text-white/70" />
            <div className="absolute inset-x-4 bottom-5 space-y-1 text-left text-[11px] text-white">
              <p className="font-bold">{ex.handle}</p>
              <p className="line-clamp-3 text-white/90">{ex.captions[net]}</p>
            </div>
          </div>
        </div>

        {/* Deliverables */}
        <div className="animate-pop space-y-4" style={{ animationDelay: "150ms" }}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Box icon={Target} title="Campaña">
              <p className="font-semibold">{ex.campaign}</p>
              <p className="mt-1 text-muted">Objetivo: {ex.goal}</p>
            </Box>
            <Box icon={Lightbulb} title="Gancho">
              <p className="font-semibold">“{ex.hook}”</p>
            </Box>
          </div>
          <Box icon={Play} title="Guion por escenas">
            <ol className="space-y-1.5">
              {ex.script.map((s, i) => (
                <li key={s} className="flex gap-2">
                  <span className="brand-gradient grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-bold text-white">{i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
          </Box>
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold tracking-wider text-muted uppercase">Texto adaptado a cada red</p>
              <div className="flex gap-1.5">
                {(["instagram", "tiktok", "youtube"] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setNet(n)}
                    className={`rounded-lg p-0.5 transition ${net === n ? "ring-2 ring-brand" : "opacity-50 hover:opacity-100"}`}
                    aria-label={n}
                  >
                    <NetworkIcon network={n as Network} className="size-7" />
                  </button>
                ))}
              </div>
            </div>
            <p key={net} className="animate-pop mt-3 text-sm">{ex.captions[net]}</p>
          </div>
          <Box icon={CalendarDays} title="En el calendario de la semana">
            <div className="flex flex-wrap gap-2">
              {ex.plan.map((p) => (
                <span key={p} className="rounded-full bg-brand-soft px-3 py-1 text-xs font-medium text-brand">
                  {p}
                </span>
              ))}
            </div>
          </Box>
        </div>
      </div>
      <p className="mt-6 text-center text-xs text-faint">Ejemplos ilustrativos de lo que el sistema prepara para cada negocio.</p>
    </div>
  );
}

function Box({ icon: Icon, title, children }: { icon: React.ComponentType<{ className?: string }>; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-5 text-sm shadow-sm">
      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold tracking-wider text-muted uppercase">
        <Icon className="size-3.5 text-brand" /> {title}
      </p>
      {children}
    </div>
  );
}
