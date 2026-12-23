import { Banknote, MessageCircle, MousePointerClick, ShoppingBag } from "lucide-react";
import {
  CampaignCard,
  DayBars,
  FunnelBars,
  MonthGrid,
  Panel,
  ProfileProgress,
  PublicationRow,
  ScriptRow,
  Stat,
  VideoTile,
  type PlanEntry,
} from "@/components/app/views";
import { FormField, Input } from "@/components/ui/Field";
import { NETWORK_NAME, type Network } from "@/components/NetworkIcon";
import { addDays, dayFromIso, isoDay, monthGrid } from "@/lib/planCalendar";
import { fillDays } from "@/lib/dayCounts";

// Sample screens for AppWindow: an invented pizzeria in the app's own views.
// A fixed month, so the server and the browser draw the same thing.

const TODAY = "2026-12-09";

function Heading({ children }: { children: React.ReactNode }) {
  return <p className="mb-5 text-[28px] leading-tight font-extrabold tracking-tight">{children}</p>;
}

export function ProfileScreen() {
  const fields = [
    ["¿Qué vendes?", "Pizza de masa madre, combo 2x1 de viernes, postres"],
    ["¿A quién?", "Familias y oficinas a 3 km"],
    ["¿Qué te hace distinto?", "La masa reposa 48 horas"],
    ["Tono de marca", "Cercano y con humor"],
  ];
  return (
    <>
      <Heading>Perfil del negocio</Heading>
      <ProfileProgress percent={92}>Mientras más completo, mejor escribe la IA.</ProfileProgress>
      <div className="mt-6 grid gap-5">
        {fields.map(([label, value], i) => (
          <div key={label} className="animate-pop" style={{ animationDelay: `${i * 120}ms` }}>
            <FormField label={label} htmlFor="">
              <Input readOnly tabIndex={-1} value={value} className="!py-3 !text-base" />
            </FormField>
          </div>
        ))}
      </div>
    </>
  );
}

const PLAN: [offset: number, format: string, platform: Network, title: string][] = [
  [0, "reel", "instagram", "La masa de 48 horas"],
  [2, "story", "instagram", "¿Borde de queso?"],
  [4, "post", "facebook", "Viernes 2x1"],
  [7, "reel", "tiktok", "Del horno a tu mesa"],
  [9, "carousel", "instagram", "4 pizzas, 4 planes"],
  [11, "post", "facebook", "Viernes 2x1"],
  [12, "reel", "youtube", "Así se estira la masa"],
  [14, "reel", "instagram", "La cena resuelta"],
  [16, "story", "instagram", "Detrás del horno"],
  [18, "post", "facebook", "Viernes 2x1"],
  [21, "reel", "tiktok", "Combo de oficina"],
  [23, "carousel", "instagram", "Menú de Navidad"],
  [25, "post", "facebook", "Viernes 2x1"],
  [28, "reel", "instagram", "Fin de año en casa"],
];

function planByDay(first: string): Map<string, PlanEntry[]> {
  const start = dayFromIso(first)!;
  return new Map(
    PLAN.map(([offset, format, platform, title], i) => {
      const day = isoDay(addDays(start, offset));
      return [day, [{ id: String(i), time: "18:00", format, platform, title, status: day < TODAY ? "published" : "planned" }]];
    })
  );
}

export function CalendarScreen({ weeks: count = 5 }: { weeks?: number }) {
  const weeks = monthGrid(2026, 11).slice(0, count);
  return (
    <div className="flex h-full flex-col">
      <Heading>Diciembre de 2026</Heading>
      <MonthGrid weeks={weeks} month0={11} todayIso={TODAY} items={planByDay(weeks[0][0])} className="min-h-0 flex-1" />
    </div>
  );
}

const VIDEOS: [title: string, cover: string][] = [
  ["La masa de 48 horas", "from-orange-500 to-rose-600"],
  ["Del horno a tu mesa", "from-amber-500 to-orange-700"],
  ["Viernes 2x1", "from-zafiro to-crepusculo"],
];

export function VideosScreen({ scripts = true }: { scripts?: boolean }) {
  return (
    <>
      <Heading>Videos</Heading>
      <div className="grid grid-cols-3 gap-4">
        {VIDEOS.map(([title, tones], i) => (
          <div key={title} className="animate-pop min-w-0" style={{ animationDelay: `${i * 140}ms` }}>
            <VideoTile title={title} meta="30 s" status="Listo" tone="success" cover={<span className={`absolute inset-0 bg-gradient-to-br ${tones}`} />} />
          </div>
        ))}
      </div>
      {scripts && (
        <Panel title="Guiones" className="mt-5" bodyClassName="divide-y divide-border p-0">
          <ScriptRow hook="¿Sabías que nuestra masa reposa 48 horas?" meta="Reel 30 s · 3 escenas" status="Video armado" tone="success" />
          <ScriptRow hook="La cena del viernes ya está resuelta" meta="Reel 30 s · 3 escenas" status="2/3 tomas" tone="warning" />
          <ScriptRow hook="El postre que nadie quiere compartir" meta="Historia · 2 escenas" status="Por grabar" tone="neutral" />
        </Panel>
      )}
    </>
  );
}

const POSTS: [network: Network, when: string][] = [
  ["instagram", "vie 6:00 pm"],
  ["facebook", "vie 6:00 pm"],
  ["tiktok", "vie 7:30 pm"],
  ["youtube", "sáb 11:00 am"],
];

export function PublishingScreen() {
  return (
    <>
      <Heading>Publicaciones</Heading>
      <Panel title="Programadas" bodyClassName="divide-y divide-border p-0">
        {POSTS.map(([n, when], i) => (
          <div key={n} className="animate-pop" style={{ animationDelay: `${i * 140}ms` }}>
            <PublicationRow platform={n} destination={`${NETWORK_NAME[n]} · Pizzería Don Leo`} detail="La masa de 48 horas · texto adaptado" when={when} status="Programado" tone="brand" />
          </div>
        ))}
      </Panel>
      <Panel title="Publicadas" className="mt-5" bodyClassName="divide-y divide-border p-0">
        <PublicationRow platform="instagram" destination="Instagram · Pizzería Don Leo" detail="Viernes 2x1" when="vie 4, 6:00 pm" status="Publicado" tone="success" />
        <PublicationRow platform="tiktok" destination="TikTok · Pizzería Don Leo" detail="Del horno a tu mesa" when="mié 2, 7:30 pm" status="Publicado" tone="success" />
      </Panel>
    </>
  );
}

const PER_DAY = [2, 1, 3, 2, 6, 4, 2, 3, 2, 4, 3, 9, 6, 3, 4, 3, 5, 4, 11, 7, 4, 5, 4, 6, 5, 13, 9, 5, 6, 7];
const END = new Date(Date.UTC(2026, 11, 30));
const DAYS = fillDays(new Map(PER_DAY.map((n, i) => [isoDay(addDays(END, i - 29)), n])), 30, END);
const TOTAL = { clicks: PER_DAY.reduce((a, b) => a + b, 0), leads: 46, won: 17 };

export function ResultsScreen({ short = false }: { short?: boolean }) {
  return (
    <>
      <Heading>Resultados</Heading>
      <div className={short ? "grid grid-cols-3 gap-4" : "grid grid-cols-2 gap-4 group-data-[menu=true]/win:grid-cols-4"}>
        <Stat icon={MousePointerClick} label="Clics" value={TOTAL.clicks} delta={24} />
        <Stat icon={MessageCircle} label="Consultas" value={TOTAL.leads} delta={18} />
        <Stat icon={ShoppingBag} label="Clientes" value={TOTAL.won} delta={12} />
        {!short && <Stat icon={Banknote} label="Ventas" value="$408" delta={15} />}
      </div>
      <div className={short ? "mt-4" : "mt-4 grid gap-4 group-data-[menu=true]/win:grid-cols-2"}>
        <Panel title="Del clic a la venta">
          <FunnelBars {...TOTAL} />
        </Panel>
        {!short && (
          <Panel title="Clics por día">
            <DayBars days={DAYS} unit="clics" />
          </Panel>
        )}
      </div>
      {!short && (
        <div className="mt-4 rounded-xl border border-border bg-surface shadow-xs">
          <CampaignCard
            title="Viernes 2x1: la masa de 48 horas"
            goal="30 pedidos esta semana"
            stage={4}
            label="Generando ventas"
            f={{ pieces: 4, published: 9, clicks: 96, leads: 31, won: 12 }}
          />
        </div>
      )}
    </>
  );
}
