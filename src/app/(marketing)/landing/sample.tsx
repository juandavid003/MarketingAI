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

// Sample screens for AppWindow: an invented dental clinic in the app's own views.
// A fixed month, so the server and the browser draw the same thing.

const TODAY = "2026-12-09";

function Heading({ children }: { children: React.ReactNode }) {
  return <p className="mb-5 text-[28px] leading-tight font-extrabold tracking-tight">{children}</p>;
}

export function ProfileScreen() {
  const fields = [
    ["¿Qué vendes?", "Limpieza dental, blanqueamiento, ortodoncia"],
    ["¿A quién?", "Familias y oficinas de la zona"],
    ["¿Qué te hace distinto?", "Citas puntuales y precios claros"],
    ["Tono de marca", "Cercano y profesional"],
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
  [1, "reel", "instagram", "Limpieza en 30 min"],
  [3, "story", "instagram", "¿Cada cuánto vas?"],
  [5, "post", "facebook", "Conoce al equipo"],
  [7, "reel", "tiktok", "Mitos del cepillado"],
  [8, "post", "facebook", "Limpieza dental"],
  [10, "carousel", "instagram", "4 hábitos diarios"],
  [12, "reel", "youtube", "Cómo usar el hilo"],
  [15, "reel", "instagram", "Limpieza dental"],
  [17, "story", "instagram", "Un día en la clínica"],
  [19, "post", "facebook", "Citas de sábado"],
  [22, "reel", "tiktok", "Limpieza dental"],
  [24, "carousel", "instagram", "Cuidado en fiestas"],
  [26, "story", "instagram", "Tu primera visita"],
  [29, "reel", "instagram", "Agenda de enero"],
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

export function CalendarScreen() {
  const weeks = monthGrid(2026, 11).slice(0, 5);
  return (
    <div className="flex h-full flex-col">
      <Heading>Diciembre de 2026</Heading>
      <MonthGrid weeks={weeks} month0={11} todayIso={TODAY} items={planByDay(weeks[0][0])} className="min-h-0 flex-1" />
    </div>
  );
}

const VIDEOS: [title: string, cover: string][] = [
  ["Limpieza en 30 min", "from-teal-500 to-cyan-800"],
  ["Mitos del cepillado", "from-sky-400 to-zafiro"],
  ["Tu primera visita", "from-zafiro to-crepusculo"],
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
          <ScriptRow hook="¿Hace cuánto no te haces una limpieza?" meta="Reel 30 s · 3 escenas" status="Video armado" tone="success" />
          <ScriptRow hook="Tres mitos del cepillado" meta="Reel 30 s · 3 escenas" status="2/3 tomas" tone="warning" />
          <ScriptRow hook="Así es tu primera visita" meta="Historia · 2 escenas" status="Por grabar" tone="neutral" />
        </Panel>
      )}
    </>
  );
}

const POSTS: [network: Network, when: string][] = [
  ["instagram", "mar 6:00 pm"],
  ["facebook", "mar 6:00 pm"],
  ["tiktok", "mar 7:30 pm"],
  ["youtube", "mié 11:00 am"],
];

export function PublishingScreen() {
  return (
    <>
      <Heading>Publicaciones</Heading>
      <Panel title="Programadas" bodyClassName="divide-y divide-border p-0">
        {POSTS.map(([n, when], i) => (
          <div key={n} className="animate-pop" style={{ animationDelay: `${i * 140}ms` }}>
            <PublicationRow platform={n} destination={`${NETWORK_NAME[n]} · Clínica Dental Sonrisa`} detail="Limpieza en 30 min · texto adaptado" when={when} status="Programado" tone="brand" />
          </div>
        ))}
      </Panel>
      <Panel title="Publicadas" className="mt-5" bodyClassName="divide-y divide-border p-0">
        <PublicationRow platform="instagram" destination="Instagram · Clínica Dental Sonrisa" detail="Limpieza dental" when="mar 8, 6:00 pm" status="Publicado" tone="success" />
        <PublicationRow platform="tiktok" destination="TikTok · Clínica Dental Sonrisa" detail="Mitos del cepillado" when="lun 7, 7:30 pm" status="Publicado" tone="success" />
      </Panel>
    </>
  );
}

const PER_DAY = [5, 3, 2, 2, 1, 3, 2, 6, 4, 2, 3, 2, 4, 3, 9, 6, 3, 4, 3, 5, 4, 11, 7, 4, 5, 4, 6, 5, 13, 9];
const END = new Date(Date.UTC(2026, 11, 30));
const DAYS = fillDays(new Map(PER_DAY.map((n, i) => [isoDay(addDays(END, i - 29)), n])), 30, END);
const TOTAL = { clicks: PER_DAY.reduce((a, b) => a + b, 0), leads: 46, won: 17 };

export function ResultsScreen() {
  return (
    <>
      <Heading>Resultados</Heading>
      <div className="grid grid-cols-2 gap-4 group-data-[menu=true]/win:grid-cols-4">
        <Stat icon={MousePointerClick} label="Clics" value={TOTAL.clicks} delta={24} />
        <Stat icon={MessageCircle} label="Consultas" value={TOTAL.leads} delta={18} />
        <Stat icon={ShoppingBag} label="Citas" value={TOTAL.won} delta={12} />
        <Stat icon={Banknote} label="Ventas" value="$595" delta={15} />
      </div>
      <div className="mt-4 grid gap-4 group-data-[menu=true]/win:grid-cols-2">
        <Panel title="Del clic a la venta">
          <FunnelBars {...TOTAL} />
        </Panel>
        <Panel title="Clics por día">
          <DayBars days={DAYS} unit="clics" />
        </Panel>
      </div>
      <div className="mt-4 rounded-xl border border-border bg-surface shadow-xs">
        <CampaignCard
          title="Limpieza dental"
          goal="12 citas esta semana"
          stage={4}
          label="Generando ventas"
          f={{ pieces: 4, published: 9, clicks: 96, leads: 31, won: 12 }}
        />
      </div>
    </>
  );
}
