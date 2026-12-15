import Link from "next/link";
import { CheckCircle2, Plus, Clock } from "lucide-react";
import { NetworkIcon, type Network } from "@/components/NetworkIcon";

export type AppStatus = {
  network: Network;
  name: string;
  account: string | null; // who it's connected as; null = not connected
  connectHref: string | null; // null = not available yet on the platform
  connectLabel?: string;
};

// The networks this business is connected to, at a glance.
export function ConnectedApps({ apps }: { apps: AppStatus[] }) {
  const connected = apps.filter((a) => a.account).length;
  return (
    <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
      <div className="flex items-center justify-between gap-3">
        <p className="font-semibold">Apps conectadas</p>
        <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand">
          {connected} de {apps.length}
        </span>
      </div>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {apps.map((app) => (
          <li
            key={app.network}
            className={`flex items-center gap-3 rounded-xl border p-3 ${
              app.account ? "border-green-600/25 bg-green-500/5" : "border-border bg-background"
            }`}
          >
            <NetworkIcon network={app.network} className={`size-10 ${app.account ? "" : "opacity-60 grayscale"}`} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{app.name}</p>
              {app.account ? (
                <p className="flex items-center gap-1 truncate text-xs text-green-700 dark:text-green-400">
                  <CheckCircle2 className="size-3.5 shrink-0" /> <span className="truncate">{app.account}</span>
                </p>
              ) : (
                <p className="text-xs text-muted">No conectada</p>
              )}
            </div>
            {!app.account &&
              (app.connectHref ? (
                <Link
                  href={app.connectHref}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-brand px-2.5 py-1.5 text-xs font-semibold text-brand-foreground hover:bg-brand-hover"
                >
                  <Plus className="size-3.5" /> {app.connectLabel ?? "Conectar"}
                </Link>
              ) : (
                <span className="inline-flex shrink-0 items-center gap-1 text-xs text-faint">
                  <Clock className="size-3.5" /> Pronto
                </span>
              ))}
          </li>
        ))}
      </ul>
    </section>
  );
}
