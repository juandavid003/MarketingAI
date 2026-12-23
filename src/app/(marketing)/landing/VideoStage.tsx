"use client";

import { useState } from "react";
import { MousePointerClick, Play, Video } from "lucide-react";
import type { LandingVideo } from "@/lib/landing";
import { LogoMark } from "@/components/Logo";
import { FlowDemo } from "./FlowDemo";
import { Tabs, panelProps } from "./ui";

type View = "video" | "tour";

// How it works, two ways: the explainer video (its link is set in /admin) and
// the interactive tour. Without a video yet, the tour goes first and the
// video's place says it's coming.
export function VideoStage({ video }: { video: LandingVideo | null }) {
  const [view, setView] = useState<View>(video ? "video" : "tour");
  return (
    <div>
      <Tabs<View>
        base="stage"
        label="Cómo quieres verlo"
        value={view}
        onChange={setView}
        items={[
          { id: "video", label: video ? "Ver el video" : "Video (muy pronto)", icon: Video },
          { id: "tour", label: "Explorarlo yo", icon: MousePointerClick },
        ]}
        className="mx-auto mb-5 flex w-fit max-w-full rounded-xl border-2 border-foreground bg-surface p-1"
        tabClassName={(on) =>
          `press flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold whitespace-nowrap max-sm:[&>svg]:hidden sm:px-5 ${on ? "bg-foreground text-background" : "text-muted hover:text-foreground"}`
        }
      />
      <div {...panelProps("stage", view)}>
        {view === "tour" ? <FlowDemo /> : <Player video={video} onTour={() => setView("tour")} />}
      </div>
    </div>
  );
}

function Player({ video, onTour }: { video: LandingVideo | null; onTour: () => void }) {
  const [started, setStarted] = useState(false);
  const frame = "relative mx-auto aspect-video w-full max-w-5xl overflow-hidden rounded-2xl border-2 border-foreground bg-noche";

  if (video?.kind === "file") {
    return (
      <div className={frame}>
        <video src={video.src} controls playsInline preload="metadata" className="size-full" aria-label="Cómo funciona MarketingAI">
          Tu navegador no puede reproducir este video.
        </video>
      </div>
    );
  }
  if (video && started) {
    return (
      <div className={frame}>
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0`}
          title="Cómo funciona MarketingAI"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          className="size-full"
        />
      </div>
    );
  }
  // YouTube loads only after the click: nothing of it before that.
  return (
    <div className={`${frame} grid place-items-center text-center text-niebla`}>
      <div className="bg-dots absolute inset-0 opacity-10" />
      <div className="relative p-6">
        {video ? (
          <button type="button" onClick={() => setStarted(true)} className="press group flex flex-col items-center gap-5">
            <span className="grid size-20 place-items-center rounded-full bg-brisa text-noche transition-transform duration-300 group-hover:scale-110">
              <Play className="size-8 translate-x-0.5 fill-current" aria-hidden />
            </span>
            <span className="display text-2xl sm:text-4xl">Mira cómo funciona</span>
          </button>
        ) : (
          <>
            <LogoMark className="mx-auto size-16 max-sm:hidden" />
            <p className="display text-2xl sm:mt-4 sm:text-4xl">El video llega muy pronto</p>
            <button
              type="button"
              onClick={onTour}
              className="press mt-5 rounded-lg bg-brisa px-5 py-3 text-sm font-semibold text-noche hover:bg-white"
            >
              Explorarlo mientras tanto
            </button>
          </>
        )}
      </div>
    </div>
  );
}
