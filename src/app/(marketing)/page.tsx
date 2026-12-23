import { headers } from "next/headers";
import Link from "next/link";
import { ArrowDown, ArrowRight } from "lucide-react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getPlanSettings } from "@/lib/credits";
import { formatCredits, planReels } from "@/lib/plan";
import { parseLandingVideo } from "@/lib/landing";
import { HeroStudio } from "./landing/HeroStudio";
import { VideoStage } from "./landing/VideoStage";
import { Solutions } from "./landing/Solutions";
import { Cases } from "./landing/Cases";
import { CASES } from "./landing/campaigns";
import { ImpactCalculator } from "./landing/ImpactCalculator";
import { PricingPanel } from "./landing/PricingPanel";

// The landing: little text, everything to try. Each section is one client
// component in ./landing; the figures come from lib/plan.ts and /admin.
export default async function Home() {
  const [session, plan, video] = await Promise.all([
    auth.api.getSession({ headers: await headers() }),
    getPlanSettings(),
    prisma.appSetting.findUnique({ where: { key: "landing_video_url" } }),
  ]);
  const price = plan.priceCents / 100;
  const href = session ? "/start" : "/signup";
  const examples = CASES.every((c) => !c.real);

  const faq: [string, string][] = [
    [
      "¿La IA se paga aparte?",
      `No. Incluye ${formatCredits(plan.creditsUsd)} créditos al mes, unos ${planReels(plan.creditsUsd)} videos de 30 segundos. Los del plan se renuevan y no se acumulan; las recargas no vencen.`,
    ],
    ["¿Necesito saber de marketing?", "No. El sistema propone y tú apruebas."],
    ["¿Garantizan más ventas?", "No. Te damos constancia y datos para saber qué funciona; vender depende también de tu oferta."],
    ["¿Puedo cancelar?", "Sí. Pagas mes a mes. Si no renuevas, el negocio se pausa."],
  ];

  return (
    <main className="flex-1 overflow-x-clip">
      <section className="mx-auto max-w-6xl px-4 pt-12 pb-20 sm:px-6 sm:pt-14">
        <div className="grid items-end gap-8 lg:grid-cols-[1.5fr_1fr]">
          <h1 className="display text-[clamp(2.75rem,8.5vw,5.25rem)] leading-[0.94] text-balance">Deja de improvisar tu contenido</h1>
          <div>
            <p className="text-lg text-muted sm:text-xl">MarketingAI planifica, produce, publica y mide el marketing de tu negocio. Pruébalo con lo que vendes.</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link href={href} className="press brand-gradient group inline-flex items-center gap-2 rounded-xl px-6 py-3.5 font-bold text-white hover:shadow-md">
                {session ? "Ir a mi cuenta" : `Empezar por $${price} al mes`}
                <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
              </Link>
              <a href="#demo" className="press group inline-flex items-center gap-2 rounded-xl px-3 py-3.5 font-bold hover:text-brand">
                Ver cómo funciona
                <ArrowDown className="size-4 transition-transform duration-300 group-hover:translate-y-1" aria-hidden />
              </a>
            </div>
          </div>
        </div>
        <div className="mt-10">
          <HeroStudio />
        </div>
      </section>

      <section id="demo" className="scroll-mt-16 border-y-2 border-foreground bg-brand-soft px-4 py-20 sm:px-6 sm:py-28">
        <h2 className="display mb-8 text-center text-4xl text-balance sm:text-6xl">Un mes de marketing, en un minuto</h2>
        <VideoStage video={parseLandingVideo(video?.value)} />
      </section>

      <Section id="soluciones" title="Pruébalo con tus manos">
        <Solutions />
      </Section>

      <Section
        id="ejemplos"
        title={examples ? "Campañas de ejemplo" : "Campañas"}
        note={examples ? "Negocios ficticios: muestran lo que se produce en un mes, no resultados de clientes." : undefined}
      >
        <Cases />
      </Section>

      <Section id="calculadora" title="¿Se paga solo? Haz la cuenta">
        <ImpactCalculator price={price} />
      </Section>

      <section id="precio" className="mx-auto max-w-6xl scroll-mt-20 px-4 pb-24 sm:px-6">
        <PricingPanel plan={plan} href={href} signedIn={session != null} />
      </section>

      <section id="faq" className="mx-auto grid max-w-6xl scroll-mt-20 gap-8 px-4 pb-28 sm:px-6 lg:grid-cols-[1fr_1.6fr]">
        <h2 className="display text-4xl sm:text-5xl">Preguntas</h2>
        <div className="border-t-2 border-foreground">
          {faq.map(([q, a]) => (
            <details key={q} name="faq" className="group border-b-2 border-foreground">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg font-bold transition-colors hover:text-brand sm:text-xl">
                {q}
                <span className="text-3xl leading-none font-light transition-transform duration-300 group-open:rotate-45" aria-hidden>
                  +
                </span>
              </summary>
              <p className="max-w-prose pb-6 text-muted">{a}</p>
            </details>
          ))}
        </div>
      </section>
    </main>
  );
}

function Section({ id, title, note, children }: { id: string; title: string; note?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mx-auto max-w-6xl scroll-mt-16 px-4 pt-20 pb-4 last-of-type:pb-24 sm:px-6 sm:pt-28 [&+#precio]:pt-20 sm:[&+#precio]:pt-28">
      <h2 className="display text-4xl text-balance sm:text-6xl">{title}</h2>
      {note && <p className="mt-3 text-muted">{note}</p>}
      <div className="mt-10">{children}</div>
    </section>
  );
}
