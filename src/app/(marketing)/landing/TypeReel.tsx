"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { useReducedMotion } from "./ui";

const SCENE_MS = 1900;
// Each scene cuts to another color of the palette, like the cuts of a reel.
const LOOKS = ["bg-noche text-niebla", "bg-brisa text-noche", "bg-crepusculo text-white", "bg-niebla text-noche"];

// A vertical reel made only of type: the on-screen text of a script, scene by
// scene. Plays while visible; can be paused and jumped through.
// `scene`/`onScene` let a script next to it follow along and jump; on its own
// it keeps count itself. The size and proportions come in `className`.
export function TypeReel({
  scenes,
  handle,
  caption,
  className,
  scene: outer,
  onScene,
}: {
  scenes: readonly string[];
  handle: string;
  caption: string;
  className?: string;
  scene?: number;
  onScene?: (scene: number) => void;
}) {
  const reduced = useReducedMotion();
  const [inner, setInner] = useState(0);
  const scene = outer ?? inner;
  const setScene = onScene ?? setInner;
  const [wanted, setWanted] = useState<boolean | null>(null); // null = not chosen yet
  const [visible, setVisible] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const playing = wanted ?? !reduced;
  const at = scene % scenes.length;

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!playing || !visible) return;
    const t = setTimeout(() => setScene((scene + 1) % scenes.length), SCENE_MS);
    return () => clearTimeout(t);
  }, [playing, visible, scene, scenes.length, setScene]);

  return (
    <div ref={root} className={cn("relative flex flex-col overflow-hidden transition-colors duration-300", LOOKS[at % LOOKS.length], className)}>
      <div className="relative z-10 flex gap-1 p-3">
        {scenes.map((s, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setScene(i)}
            aria-label={`Escena ${i + 1}: ${s}`}
            aria-current={i === at}
            className="group h-6 flex-1"
          >
            <span className="block h-1 overflow-hidden rounded-full bg-current/25 transition-all group-hover:h-1.5">
              <span
                key={i === at ? `on-${scene}` : "off"}
                className={cn("block h-full bg-current", i > at && "w-0", i === at && playing && visible && "animate-grow-x")}
                style={i === at ? { animationDuration: `${SCENE_MS}ms` } : undefined}
              />
            </span>
          </button>
        ))}
      </div>
      <p key={`${at}-${scenes[at]}`} className="reel-word display flex flex-1 items-center px-5 text-[2rem] leading-[1.02] break-words hyphens-auto">
        <span className="w-full min-w-0">{scenes[at]}</span>
      </p>
      <div className="flex items-end gap-3 p-4">
        <div className="min-w-0 flex-1 text-xs leading-snug">
          <p className="font-bold">{handle}</p>
          <p className="line-clamp-3">{caption}</p>
        </div>
        <button
          type="button"
          onClick={() => setWanted(!playing)}
          aria-label={playing ? "Pausar el reel" : "Reproducir el reel"}
          className="press grid size-10 shrink-0 place-items-center rounded-full border-2 border-current"
        >
          {playing ? <Pause className="size-4 fill-current" aria-hidden /> : <Play className="size-4 fill-current" aria-hidden />}
        </button>
      </div>
    </div>
  );
}
