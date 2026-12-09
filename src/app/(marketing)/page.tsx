import { headers } from "next/headers";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { LinkButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Radar, Wand2, Send, LineChart, Brain, KeyRound } from "lucide-react";

export default async function Home() {
  const session = await auth.api.getSession({ headers: await headers() });
  const ctaHref = session ? "/start" : "/signup";

  return (
    <main className="flex-1">
      <section className="mx-auto max-w-3xl px-6 py-20 text-center">
        <p className="text-sm font-medium text-brand">AI Growth OS para negocios locales</p>
        <h1 className="mt-3 text-4xl font-semibold text-balance sm:text-5xl">
          Tu departamento de marketing, automatizado
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-neutral-600 dark:text-neutral-400">
          No es un generador de videos. Es un sistema que convierte lo que quieres conseguir esta
          semana en campañas, las produce, las publica, lleva a la gente a tu WhatsApp y mide qué
          campañas traen consultas y ventas — y aprende de eso para la siguiente.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <LinkButton href={ctaHref} size="lg">
            {session ? "Ir a mi cuenta" : "Crear cuenta"}
          </LinkButton>
          <LinkButton href="#precio" variant="secondary" size="lg">
            Ver precio
          </LinkButton>
        </div>
      </section>

      <section className="border-t border-border bg-surface">
        <div className="mx-auto grid max-w-5xl gap-6 px-6 py-16 sm:grid-cols-2 lg:grid-cols-4">
          <Feature
            icon={Radar}
            title="1. Detecta oportunidades"
            description="Qué productos vender, qué promociones lanzar y qué comunicar, según tu negocio, las fechas que vienen y tu competencia."
          />
          <Feature
            icon={Wand2}
            title="2. Crea campañas"
            description="Videos, anuncios, publicaciones, guiones y variantes para distintos públicos, con tus fotos reales y escenas con IA."
          />
          <Feature
            icon={Send}
            title="3. Distribuye y capta"
            description="Publica en tus redes y lleva a la gente a WhatsApp, formularios, reservas o tu página de venta con enlaces medibles."
          />
          <Feature
            icon={LineChart}
            title="4. Aprende y optimiza"
            description="Qué campañas generan consultas, reservas y ventas, y qué conviene repetir o cambiar."
          />
        </div>
      </section>

      <section className="mx-auto grid max-w-5xl gap-6 px-6 py-16 sm:grid-cols-2">
        <Feature
          icon={Brain}
          title="Conserva lo que aprende de tu negocio"
          description="Tus productos, tu público, tus promociones y los resultados de cada campaña quedan en el sistema. Cada campaña nueva parte de lo que ya funcionó, no de cero."
        />
        <Feature
          icon={KeyRound}
          title="Con tus propias cuentas de Claude e Higgsfield"
          description="Claude piensa la estrategia y los textos; Higgsfield produce videos e imágenes. Pagas directo lo que usas y ves tu consumo cada mes, con topes que tú defines."
        />
      </section>

      <section id="precio" className="mx-auto max-w-3xl px-6 py-16 text-center">
        <h2 className="text-2xl font-semibold">Un solo plan, sin sorpresas</h2>
        <Card className="mx-auto mt-6 max-w-xs">
          <p className="text-3xl font-semibold">
            $100<span className="text-base font-normal text-muted">/mes</span>
          </p>
          <p className="mt-2 text-sm text-muted">
            Negocios ilimitados. El consumo de Claude e Higgsfield va en tus propias cuentas. Pago por
            transferencia, activamos tu cuenta al confirmarlo.
          </p>
          <LinkButton href={ctaHref} className="mt-4 w-full">
            {session ? "Ir a mi cuenta" : "Empezar"}
          </LinkButton>
        </Card>
        <p className="mx-auto mt-4 max-w-md text-xs text-faint">
          Te damos un proceso de marketing más organizado, constante y medible; los resultados
          dependen de tu oferta y tu mercado, no los garantizamos.
        </p>
        <p className="mt-6 text-sm text-muted">
          ¿Ya tienes cuenta?{" "}
          <Link href="/login" className="text-brand hover:underline">
            Inicia sesión
          </Link>
        </p>
      </section>
    </main>
  );
}

function Feature({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
}) {
  return (
    <div>
      <div className="flex size-10 items-center justify-center rounded-md bg-brand-soft text-brand">
        <Icon className="size-5" />
      </div>
      <p className="mt-3 font-medium">{title}</p>
      <p className="mt-1 text-sm text-muted">{description}</p>
    </div>
  );
}
