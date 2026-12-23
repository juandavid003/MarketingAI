"use client";

import { useState } from "react";
import { ArrowDown, Play } from "lucide-react";
import type { LandingVideo } from "@/lib/landing";
import { LogoMark } from "@/components/Logo";

// The video itself, playing. Only drawn after a click.
export function VideoFrame({ video }: { video: LandingVideo }) {
  return video.kind === "file" ? (
    <video src={video.src} controls autoPlay playsInline className="size-full bg-noche" aria-label="Cómo funciona MarketingAI" />
  ) : (
    <iframe
      src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&playsinline=1&rel=0`}
      title="Cómo funciona MarketingAI"
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowFullScreen
      className="size-full bg-noche"
    />
  );
}

// The explainer video. Its link is set in /admin; until then the frame keeps
// its place and points to the walkthrough below.
export function VideoStage({ video }: { video: LandingVideo | null }) {
  const [started, setStarted] = useState(false);
  const frame = "relative mx-auto aspect-video w-full max-w-5xl overflow-hidden rounded-2xl bg-noche shadow-lg";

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
        <VideoFrame video={video} />
      </div>
    );
  }
  // YouTube loads only after the click: nothing of it before that.
  return (
    <div className={`${frame} grid place-items-center text-center text-niebla`}>
      <div className="relative p-6">
        {video ? (
          <button type="button" onClick={() => setStarted(true)} className="press group flex flex-col items-center gap-5">
            <span className="grid size-20 place-items-center rounded-full bg-brisa text-noche transition-transform duration-300 group-hover:scale-110">
              <Play className="size-8 translate-x-0.5 fill-current" aria-hidden />
            </span>
            <span className="text-2xl font-extrabold tracking-tight sm:text-4xl">Mira cómo funciona</span>
          </button>
        ) : (
          <>
            <LogoMark className="mx-auto size-16 max-sm:hidden" />
            <p className="text-2xl font-extrabold tracking-tight sm:mt-4 sm:text-4xl">El video llega muy pronto</p>
            <a href="#como-funciona" className="press mt-5 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-noche hover:bg-brisa">
              Verlo paso a paso <ArrowDown className="size-4" aria-hidden />
            </a>
          </>
        )}
      </div>
    </div>
  );
}
