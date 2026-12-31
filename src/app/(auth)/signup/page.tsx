import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { safeNextPath } from "@/lib/safeNext";
import { getPlanSettings } from "@/lib/credits";
import { planParts, planReels } from "@/lib/plan";
import SignupForm from "./SignupForm";

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNextPath((await searchParams).next);
  const session = await auth.api.getSession({ headers: await headers() });
  if (session) redirect(next ?? "/start");

  const plan = await getPlanSettings();

  return (
    <div>
      <h1 className="text-2xl font-semibold">Crea tu cuenta</h1>
      <p className="mt-2 text-sm text-muted">
        {next
          ? "Te invitaron a un equipo: crea tu cuenta para aceptar la invitación. No necesitas pagar."
          : `$${planParts(plan).systemUsd} el sistema + $${planParts(plan).creditsWorthUsd} en créditos: $${plan.priceCents / 100} al mes por negocio, unos ${planReels(plan.creditsUsd)} videos de 30 s cada mes. Creas tu cuenta y pagas al configurar tu negocio, con PayPhone o transferencia.`}
      </p>

      <div className="mt-8">
        <SignupForm next={next} />
      </div>

      <p className="mt-6 text-sm text-muted">
        ¿Ya tienes cuenta?{" "}
        <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="text-brand hover:underline">
          Inicia sesión
        </Link>
      </p>
    </div>
  );
}
