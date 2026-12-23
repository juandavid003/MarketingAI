import { headers } from "next/headers";
import Link from "next/link";
import { Bricolage_Grotesque } from "next/font/google";
import { auth } from "@/lib/auth";
import { Logo } from "@/components/Logo";
import AuthNav from "./AuthNav";

// Headlines of the public pages (.display in globals.css).
const display = Bricolage_Grotesque({ variable: "--font-display", subsets: ["latin"] });

const NAV = [
  { href: "/#demo", label: "Cómo funciona" },
  { href: "/#soluciones", label: "Soluciones" },
  { href: "/#ejemplos", label: "Ejemplos" },
  { href: "/#calculadora", label: "Calculadora" },
  { href: "/#precio", label: "Precio" },
];

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() });

  return (
    <div className={`${display.variable} flex min-h-full flex-1 flex-col`}>
      <header className="sticky top-0 z-40 border-b-2 border-foreground bg-background">
        <div className="scroll-progress" aria-hidden />
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" className="transition-opacity hover:opacity-80" aria-label="MarketingAI, inicio">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-medium text-muted lg:flex">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="transition-colors hover:text-foreground">
                {n.label}
              </Link>
            ))}
          </nav>
          <AuthNav userEmail={session?.user.email ?? null} />
        </div>
      </header>

      <div className="flex flex-1 flex-col">{children}</div>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-8 text-sm text-muted">
          <div>
            <Logo size="sm" />
            <p className="mt-2 text-xs text-muted">Tu departamento de contenido y marketing, impulsado por IA.</p>
          </div>
          <div className="flex flex-wrap gap-5">
            <Link href="/privacy" className="hover:text-foreground">
              Política de privacidad
            </Link>
            <Link href="/terms" className="hover:text-foreground">
              Condiciones del servicio
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
