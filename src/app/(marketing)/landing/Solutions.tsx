"use client";

import { useState } from "react";
import { CalendarCheck2, ChartColumnIncreasing, Megaphone, PenLine } from "lucide-react";
import { NetworkIcon, NETWORK_NAME, type Network } from "@/components/NetworkIcon";
import { Choice, Slider, Tabs, panelProps } from "./ui";

type Tab = "auto" | "content" | "analytics" | "ads";

const TABS = [
  { id: "auto" as const, label: "Automatización", hint: "Tu semana, programada", icon: CalendarCheck2 },
  { id: "content" as const, label: "Contenido", hint: "Una idea, cada red", icon: PenLine },
  { id: "analytics" as const, label: "Analítica", hint: "Qué repetir y qué soltar", icon: ChartColumnIncreasing },
  { id: "ads" as const, label: "Creativos para pauta", hint: "Un mensaje por público", icon: Megaphone },
];

// What the system does, as four small tools to play with. The examples are
// fixed texts of a made-up pizzeria: no AI is called.
export function Solutions() {
  const [tab, setTab] = useState<Tab>("auto");
  return (
    <div className="grid border-2 border-foreground bg-surface lg:grid-cols-[320px_1fr]">
      <Tabs<Tab>
        base="sol"
        label="Soluciones"
        items={TABS}
        value={tab}
        onChange={setTab}
        className="grid grid-cols-2 border-b-2 border-foreground lg:grid-cols-1 lg:content-start lg:border-r-2 lg:border-b-0"
        tabClassName={(on) =>
          `press flex items-start gap-3 border-border p-3.5 max-lg:flex-col max-lg:gap-2 lg:[&>svg]:mt-1 text-left text-[15px] font-bold not-last:border-b sm:p-5 lg:text-lg max-lg:odd:border-r max-lg:[&:nth-child(3)]:border-b-0 ${
            on ? "bg-foreground text-background" : "hover:bg-brand-soft"
          }`
        }
      />
      <div {...panelProps("sol", tab)} className="min-w-0 p-5 sm:p-8 lg:min-h-[440px]">
        <div key={tab} className="animate-pop">
          {tab === "auto" && <Automation />}
          {tab === "content" && <Content />}
          {tab === "analytics" && <Analytics />}
          {tab === "ads" && <Ads />}
        </div>
      </div>
    </div>
  );
}

const Heading = ({ children }: { children: React.ReactNode }) => <h3 className="display text-2xl text-balance sm:text-3xl">{children}</h3>;

// ---------------------------------------------------------------- Automation
const DAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const PIECES = ["Reel", "Post", "Promo", "Story", "Reel", "Post", "Story"];
const FILL = [4, 1, 3, 0, 5, 2, 6]; // which day gets the next piece
const NETS = ["instagram", "facebook", "tiktok", "youtube"] as const;

function Automation() {
  const [perWeek, setPerWeek] = useState(3);
  const [nets, setNets] = useState<Network[]>(["instagram", "tiktok"]);
  const days = new Set(FILL.slice(0, perWeek));
  const total = perWeek * nets.length * 4;
  return (
    <div className="space-y-6">
      <Heading>Tú eliges el ritmo. El calendario se llena.</Heading>
      <div className="grid gap-6 sm:grid-cols-2">
        <Slider label="Piezas por semana" value={perWeek} min={1} max={7} format={String} onChange={setPerWeek} />
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-muted">Redes</legend>
          <div className="flex gap-2">
            {NETS.map((n) => {
              const on = nets.includes(n);
              return (
                <button
                  key={n}
                  type="button"
                  aria-pressed={on}
                  aria-label={NETWORK_NAME[n]}
                  onClick={() => setNets(on ? nets.filter((x) => x !== n) : [...nets, n])}
                  className={`press rounded-xl border-2 p-1 ${on ? "border-foreground" : "border-transparent opacity-40 grayscale hover:opacity-80"}`}
                >
                  <NetworkIcon network={n} className="size-9" />
                </button>
              );
            })}
          </div>
        </fieldset>
      </div>
      <ol className="grid grid-cols-7 gap-1 sm:gap-2">
        {DAYS.map((d, i) => (
          <li key={d} className="min-w-0 text-center">
            <span className="text-xs font-semibold text-muted">{d}</span>
            <div className="mt-1 flex h-24 items-end border-2 border-border p-1">
              {days.has(i) && (
                <span className="animate-pop grid h-16 w-full place-items-center bg-crepusculo text-xs font-bold text-white max-sm:[writing-mode:vertical-rl]">{PIECES[i]}</span>
              )}
            </div>
          </li>
        ))}
      </ol>
      <p aria-live="polite" className="text-lg">
        <strong className="display text-3xl tabular-nums">{total}</strong> publicaciones al mes, programadas desde un solo lugar.
      </p>
    </div>
  );
}

// ------------------------------------------------------------------- Content
type Tone = "cercano" | "directo" | "divertido";
type Net = "instagram" | "tiktok" | "youtube";
const TONES: { id: Tone; label: string }[] = [
  { id: "cercano", label: "Cercano" },
  { id: "directo", label: "Directo" },
  { id: "divertido", label: "Con humor" },
];
const COPY: Record<Tone, Record<Net, string>> = {
  cercano: {
    instagram: "Nuestra masa descansa 48 horas porque en casa nos enseñaron a no apurar lo bueno. Este viernes, 2x1 para compartir. Escríbenos.",
    tiktok: "48 horas esperando esta masa. Y vale cada minuto.",
    youtube: "La masa de 48 horas, paso a paso #Shorts",
  },
  directo: {
    instagram: "2x1 en pizzas familiares. Solo este viernes, desde las 6 pm. Pide por WhatsApp con el enlace del perfil.",
    tiktok: "Viernes. 2x1. Pizza familiar. Ya sabes qué hacer.",
    youtube: "2x1 en pizza familiar: así la hacemos #Shorts",
  },
  divertido: {
    instagram: "Nuestra masa durmió 48 horas. Tú no duermes tanto, pero al menos el viernes tienes 2x1. Escríbenos.",
    tiktok: "POV: tu pizza descansa más que tú",
    youtube: "Esta masa duerme más que yo #Shorts",
  },
};

function Content() {
  const [tone, setTone] = useState<Tone>("cercano");
  const [net, setNet] = useState<Net>("instagram");
  return (
    <div className="space-y-6">
      <Heading>La misma promo, dicha como se dice en cada red.</Heading>
      <div className="flex flex-wrap gap-6">
        <Choice label="Tono de tu marca" options={TONES} value={tone} onChange={setTone} />
        <Choice
          label="Red"
          options={[
            { id: "instagram", label: "Instagram" },
            { id: "tiktok", label: "TikTok" },
            { id: "youtube", label: "Shorts" },
          ]}
          value={net}
          onChange={setNet}
        />
      </div>
      <blockquote aria-live="polite" className="flex min-h-40 gap-4 border-l-4 border-brand bg-background p-5">
        <NetworkIcon network={net} className="size-9" />
        <p key={tone + net} className="animate-pop text-lg leading-relaxed sm:text-xl">
          {COPY[tone][net]}
        </p>
      </blockquote>
    </div>
  );
}

// ----------------------------------------------------------------- Analytics
const CAMPAIGNS = [
  { name: "2x1 viernes", clicks: 184, chats: 46, tip: "Repítela. De cada 4 clics, 1 escribe. Prueba la misma oferta con un cliente contando su pedido." },
  { name: "Masa 48 h", clicks: 140, chats: 21, tip: "Buen gancho, poca acción. Mantén el video y termina con una oferta concreta." },
  { name: "Postres", clicks: 62, chats: 4, tip: "Suéltala este mes. Ofrece el postre dentro del 2x1 en lugar de anunciarlo solo." },
  { name: "Almuerzos", clicks: 98, chats: 24, tip: "Dale más espacio. Con menos clics trae más consultas que la masa: publícala dos veces por semana." },
];

function Analytics() {
  const [at, setAt] = useState(0);
  const c = CAMPAIGNS[at];
  return (
    <div className="space-y-6">
      <Heading>Toca una campaña y mira qué haría el sistema.</Heading>
      <div className="flex h-52 items-end gap-2 border-b-2 border-foreground sm:gap-4" role="group" aria-label="Campañas del mes">
        {CAMPAIGNS.map((x, i) => (
          <button
            key={x.name}
            type="button"
            aria-pressed={i === at}
            aria-label={`${x.name}: ${x.clicks} clics, ${x.chats} consultas`}
            onClick={() => setAt(i)}
            className="group flex h-full min-w-0 flex-1 items-end gap-1"
          >
            <Bar value={x.clicks} on={i === at} tone="bg-brisa" />
            <Bar value={x.chats} on={i === at} tone="bg-crepusculo dark:bg-white" />
          </button>
        ))}
      </div>
      <div className="-mt-4 flex gap-2 text-center text-xs font-semibold sm:gap-4 sm:text-sm" aria-hidden>
        {CAMPAIGNS.map((x, i) => (
          <span key={x.name} className={`min-w-0 flex-1 ${i === at ? "" : "text-muted"}`}>
            {x.name}
          </span>
        ))}
      </div>
      <div aria-live="polite" className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-8">
        <p className="flex gap-6 text-sm text-muted">
          <span>
            <strong className="display block text-3xl text-foreground tabular-nums">{c.clicks}</strong>
            <span className="mr-1.5 inline-block size-2.5 bg-brisa" />
            clics
          </span>
          <span>
            <strong className="display block text-3xl text-foreground tabular-nums">{c.chats}</strong>
            <span className="mr-1.5 inline-block size-2.5 bg-crepusculo dark:bg-white" />
            consultas
          </span>
        </p>
        <p key={at} className="animate-pop text-lg">
          {c.tip}
        </p>
      </div>
    </div>
  );
}

function Bar({ value, on, tone }: { value: number; on: boolean; tone: string }) {
  return (
    <span
      className={`flex-1 origin-bottom transition duration-300 ease-out ${tone} ${on ? "" : "opacity-40 group-hover:opacity-75"}`}
      style={{ height: `${(value / 184) * 100}%` }}
    />
  );
}

// ----------------------------------------------------------------------- Ads
type Audience = "familias" | "oficinas" | "antiguos";
const AUDIENCES: Record<Audience, { label: string; headline: string; angle: string; cta: string; look: string }> = {
  familias: { label: "Familias", headline: "Hoy nadie cocina", angle: "Descanso y tiempo juntos", cta: "Pedir para 4", look: "bg-brisa text-noche" },
  oficinas: { label: "Oficinas", headline: "Almuerzo resuelto antes de la reunión", angle: "Rapidez y hora exacta", cta: "Pedir para el equipo", look: "bg-noche text-niebla" },
  antiguos: { label: "Clientes que no volvieron", headline: "Te guardamos tu mesa", angle: "Recuerdo y una razón para volver", cta: "Volver con 2x1", look: "bg-crepusculo text-white" },
};

function Ads() {
  const [who, setWho] = useState<Audience>("familias");
  const a = AUDIENCES[who];
  return (
    <div className="space-y-6">
      <Heading>Cambia el público y cambia el anuncio.</Heading>
      <Choice
        label="¿A quién le hablas?"
        options={(Object.keys(AUDIENCES) as Audience[]).map((id) => ({ id, label: AUDIENCES[id].label }))}
        value={who}
        onChange={setWho}
      />
      <div aria-live="polite" className="grid items-center gap-6 sm:grid-cols-[1.3fr_1fr]">
        <div key={who} className={`animate-pop flex min-h-52 flex-col justify-between gap-6 p-6 ${a.look}`}>
          <p className="display text-3xl text-balance sm:text-4xl">{a.headline}</p>
          <span className="w-fit border-2 border-current px-3 py-1.5 text-sm font-bold">{a.cta}</span>
        </div>
        <div className="space-y-3">
          <p className="text-sm text-muted">Ángulo</p>
          <p className="text-xl font-bold">{a.angle}</p>
          <p className="text-sm text-muted">Te entregamos los creativos. La inversión en anuncios la decides y la pagas tú en cada red.</p>
        </div>
      </div>
    </div>
  );
}
