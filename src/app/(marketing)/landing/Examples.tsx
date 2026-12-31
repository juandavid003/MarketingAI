"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { NetworkIcon, NETWORK_NAME } from "@/components/NetworkIcon";
import { Panel, PlanRow } from "@/components/app/views";
import type { LandingVideo } from "@/lib/landing";
import { VideoFrame } from "./VideoStage";

// An illustrative example of what the system delivers: the same invented
// dental clinic as in the rest of the page.
const EXAMPLE = {
  handle: "@clinicadentalsonrisa",
  campaign: "Limpieza dental",
  hook: "¿Hace cuánto no te haces una limpieza?",
  lines: ["Limpieza dental", "30 minutos", "Agenda tu cita 🦷"],
  captions: {
    instagram: "¿Hace cuánto no te haces una limpieza? 🦷 En 30 minutos sales con la sonrisa al día. $35, con revisión incluida. Escríbenos por WhatsApp y agenda tu cita 👇 #saluddental #limpiezadental",
    tiktok: "POV: por fin agendaste tu limpieza dental 😁 30 minutos y listo #dentista #sonrisa",
    youtube: "Así es una limpieza dental en 30 minutos #Shorts",
  },
  plan: [
    ["martes", "reel", "instagram", "Limpieza en 30 min"],
    ["jueves", "story", "instagram", "¿Cada cuánto vas?"],
    ["viernes", "post", "facebook", "Conoce al equipo"],
    ["domingo", "reel", "tiktok", "Mitos del cepillado"],
  ],
} as const;

const NETS = ["instagram", "tiktok", "youtube"] as const;

// The post as it looks on the phone. With the explainer video set in /admin,
// it plays that same video.
function Phone({ video }: { video: LandingVideo | null }) {
  const [playing, setPlaying] = useState(false);
  const start = () => {
    // Not two sounds at once with the video above.
    document.querySelectorAll("video").forEach((v) => v.pause());
    setPlaying(true);
  };
  const icon = "size-12 fill-white/85 text-white/85";
  return (
    <div className="animate-pop relative mx-auto h-[480px] w-[250px] overflow-hidden rounded-[40px] border-[6px] border-noche bg-gradient-to-br from-teal-400 via-[#2f7f8f] to-crepusculo shadow-lg max-lg:order-first">
      {video && playing ? (
        <VideoFrame video={video} />
      ) : (
        <>
          <div className="absolute inset-x-0 top-20 flex flex-col items-center gap-3 px-5 text-center">
            {EXAMPLE.lines.map((l, i) => (
              <span
                key={l}
                className="animate-pop rounded-lg bg-black/60 px-3 py-1.5 text-base font-extrabold text-white"
                style={{ animationDelay: `${300 + i * 500}ms` }}
              >
                {l}
              </span>
            ))}
          </div>
          <div className="absolute inset-x-0 bottom-0 bg-black/60 px-4 pt-3 pb-5 text-left text-xs text-white">
            <p className="font-bold">{EXAMPLE.handle}</p>
            <p className="line-clamp-2">{EXAMPLE.hook}</p>
          </div>
          {video ? (
            <button type="button" onClick={start} aria-label="Reproducir el video" className="press group absolute inset-0">
              <Play className={`absolute inset-x-0 top-[58%] mx-auto transition-transform group-hover:scale-110 ${icon}`} aria-hidden />
            </button>
          ) : (
            <Play className={`absolute inset-x-0 top-[58%] mx-auto ${icon}`} aria-hidden />
          )}
        </>
      )}
    </div>
  );
}

export function Examples({ video }: { video: LandingVideo | null }) {
  const [net, setNet] = useState<(typeof NETS)[number]>("instagram");

  return (
    <div>
      <div className="grid items-center gap-10 lg:grid-cols-[1fr_auto_1fr]">
        <div className="animate-pop mx-auto w-full max-w-sm min-w-0 lg:mr-0">
          <Panel title={EXAMPLE.campaign} hint="Campaña de la semana" bodyClassName="divide-y divide-border p-0">
            {EXAMPLE.plan.map(([when, format, platform, title]) => (
              <PlanRow key={title} when={when} item={{ id: title, time: "18:00", format, platform, title, status: "planned" }} />
            ))}
          </Panel>
        </div>

        <Phone video={video} />

        <div className="animate-pop mx-auto w-full max-w-sm min-w-0 lg:ml-0">
          <Panel
            title="Texto"
            hint={`Para ${NETWORK_NAME[net]}`}
            action={
              <div className="flex gap-1" role="group" aria-label="Red">
                {NETS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={net === n}
                    aria-label={NETWORK_NAME[n]}
                    onClick={() => setNet(n)}
                    className={`press rounded-xl p-1 ring-2 ${net === n ? "ring-brand" : "opacity-55 ring-transparent hover:opacity-100"}`}
                  >
                    <NetworkIcon network={n} className="size-8" />
                  </button>
                ))}
              </div>
            }
          >
            <p key={net} aria-live="polite" className="animate-pop min-h-40 leading-relaxed">
              {EXAMPLE.captions[net]}
            </p>
          </Panel>
        </div>
      </div>
      <p className="mt-6 text-center text-sm text-muted">Clínica ficticia, a modo de ejemplo.</p>
    </div>
  );
}
