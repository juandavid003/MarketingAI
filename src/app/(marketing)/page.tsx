import { headers } from "next/headers";
import Link from "next/link";
import { ArrowRight, PlayCircle } from "lucide-react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getPlanSettings } from "@/lib/credits";
import { parseLandingVideo } from "@/lib/landing";
import { NetworkIcon, NETWORK_NAME, type Network } from "@/components/NetworkIcon";
import { Backdrop } from "./landing/Backdrop";
import { OfficeScene } from "./landing/OfficeScene";
import { VideoStage } from "./landing/VideoStage";
import { ScrollStory } from "./landing/ScrollStory";
import { Examples } from "./landing/Examples";
import { PricingPanel } from "./landing/PricingPanel";
import { Reveal } from "./landing/Reveal";

const NETWORKS: Network[] = ["instagram", "facebook", "tiktok", "youtube", "whatsapp"];

// The landing: few words, and it unfolds with the scroll. The figures come
// from lib/plan.ts and /admin.
export default async function Home() {
  const [session, plan, video] = await Promise.all([
    auth.api.getSession({ headers: await headers() }),
    getPlanSettings(),
    prisma.appSetting.findUnique({ where: { key: "landing_video_url" } }),
  ]);
  const explainer = parseLandingVideo(video?.value);
  const href = session ? "/start" : "/signup";
  const cta = session ? "Ir a mi cuenta" : "Empezar ahora";

  return (
    <main className="relative isolate flex-1 overflow-x-clip">
      <Backdrop />
      {/* On phones the office goes right under the title, before the buttons. */}
      <section className="mx-auto grid max-w-6xl gap-x-10 gap-y-5 px-4 pt-6 pb-14 sm:px-6 sm:pt-12 sm:pb-20 lg:grid-cols-[1fr_1.3fr] lg:gap-y-8 lg:pt-20 lg:pb-24">
        <div className="lg:self-end">
          <h1 className="text-[2.1rem] leading-[1.05] font-extrabold tracking-tight text-balance sm:text-6xl xl:text-7xl">
            Deja de improvisar <span className="text-brand">tu contenido.</span>
          </h1>
          <p className="mt-2 max-w-md text-muted sm:mt-5 sm:text-xl">Tu agencia de marketing, pero digital: agentes de IA que trabajan en equipo. Tú apruebas.</p>
        </div>
        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <OfficeScene />
        </div>
        <div className="grid gap-3 sm:flex sm:flex-wrap sm:justify-center lg:justify-start lg:self-start">
          <Cta href={href}>{cta}</Cta>
          <a href="#video" className="press inline-flex items-center justify-center gap-2 rounded-xl border border-border-strong bg-surface px-5 py-3.5 font-semibold hover:border-brand hover:text-brand">
            <PlayCircle className="size-5" aria-hidden /> Ver cómo funciona
          </a>
        </div>
      </section>

      <section aria-label="Redes en las que publica y mide" className="border-y border-border bg-surface py-6">
        <div className="mask-fade-x overflow-hidden">
          <div className="animate-marquee flex w-max hover:[animation-play-state:paused]">
            {[0, 1, 2, 3].map((k) => (
              <div key={k} className="flex" aria-hidden={k > 0}>
                {NETWORKS.map((n) => (
                  <span key={n} className="mx-6 flex items-center gap-3 text-lg font-bold">
                    <NetworkIcon network={n} className="size-8" />
                    {NETWORK_NAME[n]}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="video" data-rail className="scroll-mt-16 px-4 pt-20 pb-24 sm:px-6 sm:pt-28">
        <Title>Míralo en un minuto</Title>
        <div className="widen mt-10">
          <VideoStage video={explainer} />
        </div>
      </section>

      <section id="como-funciona" data-rail className="scroll-mt-16 pt-20 sm:pt-28">
        <Title>Así trabaja cada mes</Title>
        <p className="mt-3 px-4 text-center text-lg text-muted">Este es el sistema por dentro, con una clínica dental de ejemplo.</p>
        <ScrollStory />
      </section>

      <section id="ejemplos" data-rail className="scroll-mt-16 border-y border-border bg-surface/55 px-4 py-20 sm:px-6 sm:py-28">
        <div className="mx-auto max-w-6xl">
          <Title>¿Cómo se vería en tu negocio?</Title>
          <Reveal className="mt-8">
            <Examples video={explainer} />
          </Reveal>
        </div>
      </section>

      <section id="precio" data-rail className="mx-auto max-w-6xl scroll-mt-16 px-4 py-20 sm:px-6 sm:py-28">
        <div data-rail-end>
          <Reveal>
          <PricingPanel plan={plan} href={href} signedIn={session != null} />
        </Reveal>
        </div>
      </section>
    </main>
  );
}

function Title({ children }: { children: React.ReactNode }) {
  return <h2 className="px-4 text-center text-3xl font-extrabold tracking-tight text-balance sm:text-5xl">{children}</h2>;
}

function Cta({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="press brand-gradient group inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 font-semibold text-white hover:shadow-md">
      {children}
      <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
    </Link>
  );
}
