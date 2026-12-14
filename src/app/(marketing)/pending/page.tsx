import { redirect } from "next/navigation";
import { requireUser, listAccessibleBusinesses } from "@/lib/dal";
import { accountActive } from "@/lib/access";
import { Clock } from "lucide-react";

export default async function PendingPage() {
  const user = await requireUser();
  // Active accounts, and managers invited to an active owner's business,
  // have somewhere to go.
  if (accountActive(user) || (await listAccessibleBusinesses(user)).length > 0) {
    redirect("/start");
  }

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center px-6 py-16 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand">
        <Clock className="size-6" />
      </div>
      <h1 className="mt-4 text-2xl font-semibold">Tu cuenta está deshabilitada</h1>
      <p className="mt-3 text-sm text-muted">
        MarketingAI pausó el acceso a esta cuenta. Escríbenos para reactivarla; en cuanto
        lo hagamos vas a poder entrar aquí mismo, sin hacer nada más.
      </p>
    </main>
  );
}
