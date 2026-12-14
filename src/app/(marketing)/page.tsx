import { headers } from "next/headers";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  CircleHelp,
  PlayCircle,
  CalendarDays,
  Clapperboard,
  Send,
  ChartColumnIncreasing,
  Brain,
  Megaphone,
  Layers,
  FileText,
  Store,
  X,
  KeyRound,
  Loader2,
  Sparkles,
  Repeat,
} from "lucide-react";
import { auth } from "@/lib/auth";
import { LogoMark } from "@/components/Logo";
import { Reveal, CountUp } from "./landing/Reveal";
import { FlowDemo } from "./landing/FlowDemo";
import { Examples } from "./landing/Examples";
import { NetworkIcon, NETWORK_NAME, type Network } from "./landing/NetworkIcon";

const PRICE = 99;

export default async function Home() {
  const session = await auth.api.getSession({ headers: await headers() });
  const ctaHref = session ? "/start" : "/signup";
  const ctaLabel = session ? "Ir a mi cuenta" : `Empezar por $${PRICE}/mes`;

  return (
    <main className="flex-1 overflow-x-clip">
      {/* ------------------------------------------------------------ Hero */}
      <section className="relative isolate">
        <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="bg-dots absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,#000_30%,transparent_75%)]" />
          <div className="animate-blob absolute -top-40 left-1/2 size-[520px] -translate-x-[70%] rounded-full bg-indigo-500/25 blur-3xl" />
          <div className="animate-blob absolute -top-20 left-1/2 size-[420px] translate-x-[10%] rounded-full bg-violet-500/25 blur-3xl [animation-delay:-6s]" />
        </div>

        <div className="mx-auto grid max-w-6xl items-center gap-14 px-6 pt-16 pb-20 lg:grid-cols-[1.1fr_1fr] lg:pt-24">
          <div>
            <Link
              href="#redes"
              className="animate-pop inline-flex items-center gap-2 rounded-full border border-border bg-surface/80 px-3 py-1 text-xs font-medium shadow-xs backdrop-blur"
            >
              <span className="brand-gradient rounded-full px-2 py-0.5 text-[10px] font-bold text-white">NUEVO</span>
              Publica también en TikTok y YouTube Shorts
              <ArrowRight className="size-3" />
            </Link>
            <h1 className="animate-pop mt-6 text-4xl leading-[1.05] font-extrabold tracking-tight text-balance sm:text-6xl" style={{ animationDelay: "80ms" }}>
              Deja de improvisar <span className="text-gradient animate-gradient">tu contenido.</span>
            </h1>
            <p className="animate-pop mt-5 max-w-xl text-lg text-muted text-pretty" style={{ animationDelay: "160ms" }}>
              MarketingAI es tu departamento de contenido y marketing: un sistema que{" "}
              <strong className="text-foreground">planifica, produce, publica y analiza</strong> el marketing de tu negocio
              durante todo el mes. Sin estar pendiente de qué publicar cada día.
            </p>
            <div className="animate-pop mt-8 flex flex-wrap items-center gap-3" style={{ animationDelay: "240ms" }}>
              <Link
                href={ctaHref}
                className="brand-gradient group inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-base font-semibold text-white shadow-lg shadow-indigo-500/30 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-indigo-500/40"
              >
                {ctaLabel}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link
                href="#demo"
                className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-5 py-3.5 text-base font-semibold shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <PlayCircle className="size-5 text-brand" /> Ver cómo funciona
              </Link>
            </div>
            <ul className="animate-pop mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted" style={{ animationDelay: "320ms" }}>
              {["Plan mensual listo", "12 piezas al mes", "Instagram, Facebook, TikTok y YouTube"].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <Check className="size-4 text-emerald-500" /> {t}
                </li>
              ))}
            </ul>
          </div>

          <HeroVisual />
        </div>
      </section>

      {/* ------------------------------------------------------- Networks */}
      <section id="redes" className="border-y border-border bg-surface/60 py-6">
        <p className="text-center text-xs font-semibold tracking-wider text-faint uppercase">
          Publica y mide desde un solo lugar
        </p>
        <div className="mask-fade-x mt-4 overflow-hidden">
          <div className="animate-marquee flex w-max gap-4">
            {[0, 1].map((k) => (
              <div key={k} className="flex gap-4" aria-hidden={k === 1}>
                {(["instagram", "facebook", "tiktok", "youtube", "whatsapp", "instagram", "facebook", "tiktok", "youtube", "whatsapp"] as Network[]).map((n, i) => (
                  <span key={`${n}-${i}`} className="flex items-center gap-2.5 rounded-full border border-border bg-surface px-4 py-2 text-sm font-semibold shadow-xs">
                    <NetworkIcon network={n} className="size-7" />
                    {NETWORK_NAME[n]}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------- Problem */}
      <section className="mx-auto max-w-6xl px-6 py-24">
        <Reveal className="mx-auto max-w-3xl text-center">
          <SectionEyebrow>No es otra app para generar videos</SectionEyebrow>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">
            Es el sistema que te evita contratar a alguien para organizar tu contenido
          </h2>
          <p className="mt-4 text-lg text-muted">
            Perseguir ideas, preparar campañas, producir y publicar cada semana consume tiempo que tu negocio no tiene.
            MarketingAI se encarga del proceso completo.
          </p>
        </Reveal>

        <div className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[
            ["No sabes qué publicar", "Tienes un calendario de contenido para todo el mes"],
            ["Publicas cuando te acuerdas", "Campañas y publicaciones planificadas y programadas"],
            ["No sabes cómo promocionar tus productos", "Recibes ideas, ganchos y guiones publicitarios"],
            ["Pierdes horas creando videos", "Gran parte de la producción se hace sola"],
            ["Publicas, pero no sabes qué funciona", "Métricas por campaña y recomendaciones claras"],
            ["Siempre empiezas de cero", "El sistema recuerda tu negocio y lo que ya funcionó"],
          ].map(([pain, fix], i) => (
            <Reveal key={pain} delay={i * 70}>
              <div className="group h-full rounded-2xl border border-border bg-surface p-5 shadow-xs transition hover:-translate-y-1 hover:border-brand/40 hover:shadow-md">
                <p className="flex items-start gap-2 text-sm text-muted line-through decoration-red-400/60">
                  <X className="mt-0.5 size-4 shrink-0 text-red-500" /> {pain}
                </p>
                <p className="mt-3 flex items-start gap-2 font-semibold">
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-emerald-500 text-white">
                    <Check className="size-3.5" />
                  </span>
                  {fix}
                </p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ----------------------------------------------------------- Demo */}
      <section id="demo" className="relative isolate scroll-mt-20 bg-[#07080d] py-24 text-white">
        <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="animate-blob absolute top-10 left-1/4 size-[480px] rounded-full bg-indigo-600/20 blur-3xl" />
          <div className="animate-blob absolute right-1/4 bottom-0 size-[380px] rounded-full bg-violet-600/20 blur-3xl [animation-delay:-8s]" />
        </div>
        <div className="mx-auto max-w-6xl px-6">
          <Reveal className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold tracking-wider text-indigo-300 uppercase">Míralo en acción</p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Un mes de marketing, en un minuto</h2>
            <p className="mt-4 text-white/70">
              Así trabaja MarketingAI con un negocio real: aprende, planifica, produce, publica y mide. Y vuelve a empezar, cada vez
              mejor.
            </p>
          </Reveal>
          <Reveal delay={150} className="mt-12">
            <FlowDemo />
          </Reveal>
        </div>
      </section>

      {/* --------------------------------------------------- How it works */}
      <section id="como-funciona" className="mx-auto max-w-6xl scroll-mt-20 px-6 py-24">
        <Reveal className="mx-auto max-w-2xl text-center">
          <SectionEyebrow>Cómo funciona</SectionEyebrow>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Un ciclo que se repite cada mes, solo</h2>
        </Reveal>
        <div className="relative mt-14">
          <div className="absolute top-7 right-[10%] left-[10%] hidden h-0.5 bg-gradient-to-r from-indigo-500/0 via-indigo-500/40 to-violet-500/0 lg:block" />
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { icon: Brain, t: "Aprende", d: "Tu negocio, productos, clientes, promociones y lo que te diferencia." },
              { icon: CalendarDays, t: "Planifica", d: "Calendario mensual con campañas, fechas clave e ideas de contenido." },
              { icon: Clapperboard, t: "Produce", d: "Guiones, escenas y videos publicitarios listos para revisar." },
              { icon: Send, t: "Publica", d: "Programado en Instagram, Facebook, TikTok y YouTube Shorts." },
              { icon: ChartColumnIncreasing, t: "Mejora", d: "Qué funcionó, qué repetir y qué cambiar el mes siguiente." },
            ].map((s, i) => (
              <Reveal key={s.t} delay={i * 100} className="relative text-center">
                <div className="brand-gradient relative mx-auto grid size-14 place-items-center rounded-2xl text-white shadow-lg shadow-indigo-500/25">
                  <s.icon className="size-6" />
                  <span className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full border border-border bg-surface text-xs font-bold text-foreground">
                    {i + 1}
                  </span>
                </div>
                <p className="mt-4 text-lg font-bold">{s.t}</p>
                <p className="mt-1 text-sm text-muted">{s.d}</p>
              </Reveal>
            ))}
          </div>
          <Reveal delay={500} className="mt-10 flex justify-center">
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-soft px-4 py-2 text-sm font-medium text-brand">
              <Repeat className="size-4" /> Y el mes siguiente parte de lo que aprendió
            </span>
          </Reveal>
        </div>
      </section>

      {/* ------------------------------------------------------- Examples */}
      <section id="ejemplos" className="scroll-mt-20 border-y border-border bg-surface/60 py-24">
        <div className="mx-auto max-w-6xl px-6">
          <Reveal className="mx-auto max-w-2xl text-center">
            <SectionEyebrow>Ejemplos</SectionEyebrow>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Lo que recibe tu negocio, pieza por pieza</h2>
            <p className="mt-4 text-muted">Campaña, gancho, guion, video y el texto adaptado a cada red. Elige un tipo de negocio.</p>
          </Reveal>
          <Reveal delay={120} className="mt-10">
            <Examples />
          </Reveal>
        </div>
      </section>

      {/* --------------------------------------------------- Deliverables */}
      <section className="mx-auto max-w-6xl px-6 py-24">
        <Reveal className="mx-auto max-w-2xl text-center">
          <SectionEyebrow>Cada mes recibes</SectionEyebrow>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Entregables concretos, no funciones sueltas</h2>
        </Reveal>
        <div className="mt-12 grid grid-cols-2 gap-4 lg:grid-cols-3">
          {[
            { n: 1, icon: CalendarDays, t: "Plan mensual", d: "Estrategia y calendario de contenido." },
            { n: 4, icon: Megaphone, t: "Campañas", d: "Promociones o temas comerciales." },
            { n: 12, icon: Layers, t: "Piezas de contenido", d: "Videos o publicaciones planificadas." },
            { n: 4, icon: Send, t: "Redes sociales", d: "Instagram, Facebook, TikTok y YouTube." },
            { n: 1, icon: FileText, t: "Reporte mensual", d: "Resultados y oportunidades." },
            { n: 1, icon: Store, t: "Perfil de marca", d: "Tu negocio y tu estilo, siempre a mano." },
          ].map((x, i) => (
            <Reveal key={x.t} delay={i * 80}>
              <div className="group relative h-full overflow-hidden rounded-2xl border border-border bg-surface p-6 shadow-xs transition hover:-translate-y-1 hover:shadow-lg">
                <div className="brand-gradient absolute -top-10 -right-10 size-28 rounded-full opacity-10 transition-transform duration-500 group-hover:scale-150" />
                <x.icon className="size-5 text-brand" />
                <p className="text-gradient mt-3 text-5xl font-extrabold">
                  <CountUp to={x.n} duration={900 + x.n * 40} />
                </p>
                <p className="mt-1 font-bold">{x.t}</p>
                <p className="mt-1 text-sm text-muted">{x.d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------------- Value */}
      <section className="mx-auto max-w-6xl px-6 pb-24">
        <Reveal>
          <div className="brand-gradient animate-gradient relative overflow-hidden rounded-3xl p-8 text-white shadow-2xl shadow-indigo-500/30 sm:p-12">
            <div className="bg-dots absolute inset-0 opacity-20" />
            <div className="relative grid items-center gap-10 lg:grid-cols-2">
              <div>
                <p className="text-sm font-semibold tracking-wider text-white/70 uppercase">Haz la cuenta</p>
                <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
                  Por ${PRICE} al mes tienes tu marketing de contenido organizado y funcionando
                </h2>
                <p className="mt-4 text-white/80">
                  Y además del contenido, el calendario, la estrategia, la publicación y el análisis vienen incluidos. Sin estar
                  pendiente de qué publicar todos los días.
                </p>
              </div>
              <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-3 text-center">
                <MathBox big={`$${PRICE}`} small="al mes" />
                <span className="text-3xl font-light text-white/60">÷</span>
                <MathBox big="12" small="piezas" />
                <span className="text-3xl font-light text-white/60">=</span>
                <MathBox big={<CountUp to={PRICE / 12} decimals={2} prefix="$" />} small="por pieza" highlight />
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* -------------------------------------------------------- Pricing */}
      <section id="precio" className="relative isolate scroll-mt-20 px-6 pb-24">
        <Reveal className="mx-auto max-w-2xl text-center">
          <SectionEyebrow>Precio</SectionEyebrow>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Un solo plan, sin sorpresas</h2>
        </Reveal>
        <Reveal delay={120} className="mx-auto mt-10 max-w-lg">
          <div className="relative rounded-3xl bg-gradient-to-b from-indigo-500 to-violet-600 p-px shadow-2xl shadow-indigo-500/25">
            <div className="rounded-[23px] bg-surface p-8">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <LogoMark className="size-10" />
                  <div>
                    <p className="text-lg font-extrabold">AI Content Growth</p>
                    <p className="text-sm text-muted">Tu departamento de contenido y marketing</p>
                  </div>
                </div>
              </div>
              <p className="mt-6 flex items-end gap-1">
                <span className="text-6xl font-extrabold tracking-tight">${PRICE}</span>
                <span className="mb-2 text-muted">/ mes</span>
              </p>
              <ul className="mt-6 space-y-3 text-sm">
                {[
                  ["Estrategia de contenido", "aprende tu negocio, productos, clientes y diferenciadores"],
                  ["Plan mensual de marketing", "calendario, campañas, promociones e ideas"],
                  ["Producción de contenido", "guiones, escenas, prompts y videos listos para revisar"],
                  ["Distribución", "Instagram, Facebook, TikTok y YouTube Shorts"],
                  ["Análisis de resultados", "rendimiento por campaña y recomendaciones"],
                  ["Mejora continua", "aprende qué formatos, mensajes y promociones funcionan"],
                ].map(([t, d]) => (
                  <li key={t} className="flex gap-3">
                    <span className="brand-gradient mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-white">
                      <Check className="size-3.5" />
                    </span>
                    <span>
                      <strong>{t}:</strong> <span className="text-muted">{d}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <Link
                href={ctaHref}
                className="brand-gradient group mt-8 flex w-full items-center justify-center gap-2 rounded-xl px-6 py-4 text-base font-semibold text-white shadow-lg shadow-indigo-500/30 transition hover:-translate-y-0.5"
              >
                {session ? "Ir a mi cuenta" : "Empezar ahora"}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <div className="mt-5 flex gap-3 rounded-xl bg-background p-4 text-xs text-muted">
                <KeyRound className="size-4 shrink-0 text-brand" />
                <p>
                  La generación con IA (Claude e Higgsfield) se paga según tu consumo, directo en tus propias cuentas, con topes
                  mensuales que tú defines. Pago del plan por transferencia: activamos tu cuenta al confirmarlo.
                </p>
              </div>
            </div>
          </div>
          <p className="mx-auto mt-5 max-w-md text-center text-xs text-faint">
            Te damos un proceso de marketing organizado, constante y medible. Los resultados dependen de tu oferta y tu mercado; no
            garantizamos ventas.
          </p>
        </Reveal>
      </section>

      {/* ------------------------------------------------------------ FAQ */}
      <section id="faq" className="scroll-mt-20 border-t border-border bg-surface/60 py-24">
        <div className="mx-auto max-w-3xl px-6">
          <Reveal className="text-center">
            <SectionEyebrow>Preguntas frecuentes</SectionEyebrow>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight">Lo que suelen preguntarnos</h2>
          </Reveal>
          <div className="mt-10 space-y-3">
            {[
              [
                "¿Es un generador de videos con IA?",
                "No. Los videos son una parte. MarketingAI organiza todo el proceso: aprende tu negocio, arma el plan del mes, prepara campañas, produce las piezas, las publica en tus redes y mide qué funcionó para el mes siguiente.",
              ],
              [
                "¿Cuánto cuesta la IA aparte de los $99?",
                "Depende de cuánto produzcas. Conectas tus propias cuentas de Claude e Higgsfield, ves el costo estimado antes de cada acción y defines un tope mensual para no llevarte sorpresas.",
              ],
              [
                "¿En qué redes publica?",
                "Instagram, Facebook, TikTok y YouTube Shorts. Conectas cada cuenta una vez y programas desde un solo lugar; el texto y el formato se adaptan a cada red.",
              ],
              [
                "¿Necesito saber de marketing?",
                "No. El sistema propone el plan, las campañas y los guiones. Tú revisas, ajustas lo que quieras y apruebas.",
              ],
              [
                "¿Garantizan más ventas?",
                "No prometemos ventas. Lo que sí tienes es continuidad, ahorro de tiempo y un proceso medible: sabrás qué campañas traen clics y consultas, y el sistema lo usa para mejorar.",
              ],
              ["¿Puedo cancelar cuando quiera?", "Sí. Pagas mes a mes por transferencia, sin permanencia: si no renuevas, tu cuenta se pausa."],
            ].map(([q, a]) => (
              <details key={q} className="group rounded-2xl border border-border bg-surface p-5 shadow-xs open:shadow-md">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                  <span className="flex items-center gap-2">
                    <CircleHelp className="size-4 shrink-0 text-brand" /> {q}
                  </span>
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-background text-muted transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 pl-6 text-sm text-muted">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------ Final CTA */}
      <section className="px-6 py-24">
        <Reveal className="mx-auto max-w-4xl text-center">
          <LogoMark className="animate-float mx-auto size-16 shadow-2xl shadow-indigo-500/40 [border-radius:18px]" />
          <h2 className="mt-8 text-3xl font-extrabold tracking-tight text-balance sm:text-5xl">
            Ten un sistema que trabaja tu marketing <span className="text-gradient">todo el mes</span>
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-muted">Planifica, produce, publica y analiza. Tú te dedicas a tu negocio.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href={ctaHref}
              className="brand-gradient group inline-flex items-center gap-2 rounded-xl px-7 py-4 text-base font-semibold text-white shadow-lg shadow-indigo-500/30 transition hover:-translate-y-0.5"
            >
              {ctaLabel}
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
            </Link>
            {!session && (
              <Link href="/login" className="inline-flex items-center rounded-xl px-5 py-4 font-semibold text-muted hover:text-foreground">
                Ya tengo cuenta
              </Link>
            )}
          </div>
        </Reveal>
      </section>
    </main>
  );
}

function SectionEyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="inline-flex items-center gap-1.5 text-sm font-semibold tracking-wider text-brand uppercase">
      <Sparkles className="size-3.5" /> {children}
    </p>
  );
}

function MathBox({ big, small, highlight }: { big: React.ReactNode; small: string; highlight?: boolean }) {
  return (
    <div className={`rounded-2xl p-4 ${highlight ? "bg-white text-indigo-700 shadow-xl" : "bg-white/10 backdrop-blur"}`}>
      <p className="text-2xl font-extrabold sm:text-3xl">{big}</p>
      <p className={`text-xs ${highlight ? "text-indigo-500" : "text-white/70"}`}>{small}</p>
    </div>
  );
}

// "Your marketing week, running": tasks that check themselves off, with
// floating chips around.
function HeroVisual() {
  const tasks = [
    { icon: CalendarDays, t: "Plan de diciembre", s: "12 piezas · 4 campañas", done: true },
    { icon: Clapperboard, t: "3 videos producidos", s: "Listos para revisar", done: true },
    { icon: Send, t: "Programado en 4 redes", s: "Vie 6:00 pm", done: true },
    { icon: ChartColumnIncreasing, t: "Reporte del mes", s: "Analizando campañas…", done: false },
  ];
  return (
    <div className="relative mx-auto w-full max-w-md lg:max-w-none">
      <div className="animate-float relative rounded-3xl border border-border bg-surface/90 p-5 shadow-2xl shadow-indigo-500/15 backdrop-blur">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <LogoMark className="size-9" />
            <div>
              <p className="text-sm font-bold">Tu semana de marketing</p>
              <p className="text-xs text-muted">Pizzería Don Leo</p>
            </div>
          </div>
          <span className="flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            <span className="animate-pulse-ring size-2 rounded-full bg-emerald-500" /> En marcha
          </span>
        </div>
        <ul className="mt-5 space-y-2.5">
          {tasks.map((x, i) => (
            <li
              key={x.t}
              className="animate-pop flex items-center gap-3 rounded-2xl border border-border bg-background/60 p-3"
              style={{ animationDelay: `${500 + i * 450}ms` }}
            >
              <span className="grid size-9 place-items-center rounded-xl bg-brand-soft text-brand">
                <x.icon className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{x.t}</p>
                <p className="text-xs text-muted">{x.s}</p>
              </div>
              {x.done ? (
                <span className="animate-pop grid size-6 place-items-center rounded-full bg-emerald-500 text-white" style={{ animationDelay: `${900 + i * 450}ms` }}>
                  <Check className="size-3.5" />
                </span>
              ) : (
                <Loader2 className="size-5 animate-spin text-brand" />
              )}
            </li>
          ))}
        </ul>
        <div className="mt-4 rounded-2xl bg-background/60 p-3">
          <div className="flex justify-between text-xs">
            <span className="font-semibold">Contenido del mes</span>
            <span className="text-muted">9 de 12</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-border">
            <div className="brand-gradient animate-grow-x h-full w-3/4 rounded-full" style={{ animationDuration: "1600ms", animationDelay: "800ms" }} />
          </div>
        </div>
      </div>

      {/* Floating chips */}
      <div className="animate-float absolute -top-14 left-4 hidden items-center gap-2 rounded-2xl border border-border bg-surface px-3 py-2 shadow-lg sm:flex [animation-delay:-2s]">
        <NetworkIcon network="tiktok" className="size-7" />
        <div className="text-xs">
          <p className="font-semibold">Publicado en TikTok</p>
          <p className="text-muted">hace 2 min</p>
        </div>
      </div>
      <div className="animate-float absolute -right-10 top-[38%] hidden items-center gap-2 rounded-2xl border border-border bg-surface px-3 py-2 shadow-lg sm:flex [animation-delay:-4s]">
        <NetworkIcon network="whatsapp" className="size-7" />
        <div className="text-xs">
          <p className="font-semibold">Nueva consulta</p>
          <p className="text-muted">desde la campaña 2x1</p>
        </div>
      </div>
      <div className="animate-float absolute -bottom-6 left-8 hidden items-center gap-2 rounded-2xl border border-border bg-surface px-3 py-2 shadow-lg sm:flex [animation-delay:-1s]">
        <NetworkIcon network="youtube" className="size-7" />
        <NetworkIcon network="instagram" className="size-7" />
        <NetworkIcon network="facebook" className="size-7" />
        <p className="text-xs font-semibold">Programado</p>
      </div>
    </div>
  );
}
