import { headers } from "next/headers";
import Link from "next/link";
import { ArrowRight, PlayCircle } from "lucide-react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getPlanSettings } from "@/lib/credits";
import { CREDIT_PACKS, planReels } from "@/lib/plan";
import { parseLandingVideo } from "@/lib/landing";
import { NetworkIcon, NETWORK_NAME, type Network } from "@/components/NetworkIcon";
import { Backdrop } from "./landing/Backdrop";
import { HeroBoard } from "./landing/HeroBoard";
import { VideoStage } from "./landing/VideoStage";
import { Worries } from "./landing/Worries";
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
  const price = plan.priceCents / 100;
  const href = session ? "/start" : "/signup";
  const cta = session ? "Ir a mi cuenta" : `Empezar por $${price}/mes`;

  const faq: [string, string][] = [
    [
      "¿La IA se paga aparte?",
      `No. Los $${price} ya la incluyen: unos ${planReels(plan.creditsUsd)} videos de 30 segundos al mes, que se renuevan y no se acumulan. Si quieres más, recargas desde $${CREDIT_PACKS[0].priceCents / 100}, y esas recargas no vencen.`,
    ],
    ["¿Necesito saber de marketing?", "No. El sistema propone y tú apruebas."],
    ["¿Garantizan más ventas?", "No. Tienes constancia y datos para saber qué funciona; vender depende también de tu oferta."],
    ["¿Puedo cancelar?", "Sí. Pagas mes a mes. Si no renuevas, el negocio se pausa."],
  ];

  return (
    <main className="relative isolate flex-1 overflow-x-clip">
      <Backdrop />
      <section data-shape="loose" className="mx-auto grid max-w-6xl items-center gap-14 px-4 pt-14 pb-20 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pt-24 lg:pb-28">
        <div data-quiet>
          <h1 className="text-[2.75rem] leading-[1.03] font-extrabold tracking-tight text-balance sm:text-7xl">
            Deja de improvisar <span className="text-brand">tu contenido.</span>
          </h1>
          <p className="mt-5 max-w-md text-lg text-muted sm:text-xl">Planifica, produce, publica y mide el marketing de tu negocio, todo el mes.</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Cta href={href}>{cta}</Cta>
            <a href="#video" className="press inline-flex items-center gap-2 rounded-xl border border-border-strong bg-surface px-5 py-3.5 font-semibold hover:border-brand hover:text-brand">
              <PlayCircle className="size-5" aria-hidden /> Ver cómo funciona
            </a>
          </div>
        </div>
        <HeroBoard />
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

      <section id="video" data-shape="calendar" className="scroll-mt-16 px-4 pt-20 pb-24 sm:px-6 sm:pt-28">
        <Title>Míralo en un minuto</Title>
        <div className="widen mt-10">
          <VideoStage video={parseLandingVideo(video?.value)} />
        </div>
      </section>

      <section data-shape="lanes" className="border-y border-border bg-surface/55 px-4 py-24 sm:px-6 sm:py-36">
        <h2 className="sr-only">Lo que deja de preocuparte</h2>
        <div className="mx-auto max-w-6xl">
          <Worries />
        </div>
      </section>

      <section id="como-funciona" data-shape="bars" className="scroll-mt-16 pt-20 sm:pt-28">
        <Title>Así trabaja cada mes</Title>
        <ScrollStory />
      </section>

      <section id="ejemplos" data-shape="calendar" className="scroll-mt-16 border-y border-border bg-surface/55 px-4 py-20 sm:px-6 sm:py-28">
        <div className="mx-auto max-w-6xl">
          <Title>¿Cómo se vería en tu negocio?</Title>
          <Reveal className="mt-8">
            <Examples />
          </Reveal>
        </div>
      </section>

      <section id="precio" data-shape="growth" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-20 sm:px-6 sm:py-28">
        <Reveal>
          <PricingPanel plan={plan} href={href} signedIn={session != null} />
        </Reveal>
      </section>

      <section id="faq" className="mx-auto max-w-3xl scroll-mt-16 px-4 pb-24 sm:px-6">
        <Title>Preguntas</Title>
        <div data-quiet className="mt-8 divide-y divide-border border-y border-border">
          {faq.map(([q, a]) => (
            <details key={q} name="faq" className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg font-bold transition-colors hover:text-brand">
                {q}
                <span className="text-2xl leading-none font-light transition-transform duration-300 group-open:rotate-45" aria-hidden>
                  +
                </span>
              </summary>
              <p className="pb-5 text-muted">{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="brand-gradient px-4 py-20 text-center text-white sm:px-6 sm:py-28">
        <h2 className="mx-auto max-w-4xl text-3xl font-extrabold tracking-tight text-balance sm:text-5xl">Tú atiende tu negocio. Del contenido nos encargamos.</h2>
        <Link href={href} className="press group mt-8 inline-flex items-center gap-2 rounded-xl bg-white px-7 py-4 font-bold text-crepusculo hover:bg-niebla">
          {cta}
          <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
        </Link>
      </section>
    </main>
  );
}

function Title({ children }: { children: React.ReactNode }) {
  return <h2 data-quiet className="px-4 text-center text-3xl font-extrabold tracking-tight text-balance sm:text-5xl">{children}</h2>;
}

function Cta({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="press brand-gradient group inline-flex items-center gap-2 rounded-xl px-6 py-3.5 font-semibold text-white hover:shadow-md">
      {children}
      <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
    </Link>
  );
}
