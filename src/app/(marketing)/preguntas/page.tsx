import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getPlanSettings } from "@/lib/credits";
import { CREDIT_PACKS, planParts, planReels } from "@/lib/plan";

export const metadata: Metadata = { title: "Preguntas · MarketingAI" };
// The figures come from /admin.
export const dynamic = "force-dynamic";

export default async function QuestionsPage() {
  const plan = await getPlanSettings();
  const { systemUsd, creditsWorthUsd } = planParts(plan);
  const price = plan.priceCents / 100;
  const faq: [string, string][] = [
    [
      "¿Qué incluyen los créditos?",
      `De los $${price}, $${systemUsd} son el sistema y $${creditsWorthUsd} son créditos para crear con IA: unos ${planReels(plan.creditsUsd)} videos de 30 segundos. Se renuevan cada mes y no se acumulan.`,
    ],
    [
      "¿Y si se me acaban?",
      `Recargas cuando quieras, desde $${CREDIT_PACKS[0].priceCents / 100}, mientras tu plan esté activo. Lo que recargas no vence.`,
    ],
    [
      "¿Cómo serán las respuestas con IA?",
      "Están en camino. Responderán con la información que tú apruebes, sin inventar precios, promociones ni disponibilidad, y harán seguimiento solo a quien lo autorice.",
    ],
    ["¿Necesito saber de marketing?", "No. El sistema propone y tú apruebas."],
    ["¿Garantizan más ventas?", "No. Tienes constancia y datos para saber qué funciona; vender depende también de tu oferta."],
    ["¿Puedo cancelar?", "Sí. Pagas mes a mes. Si no renuevas, el negocio se pausa."],
  ];

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-14">
      <Link href="/" className="press inline-flex items-center gap-2 rounded-lg py-2 font-semibold text-brand hover:text-brand-hover">
        <ArrowLeft className="size-4" aria-hidden /> Volver al inicio
      </Link>
      <h1 className="mt-6 text-4xl font-extrabold tracking-tight sm:text-5xl">Preguntas</h1>
      <div className="mt-8 divide-y divide-border border-y border-border">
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
    </main>
  );
}
