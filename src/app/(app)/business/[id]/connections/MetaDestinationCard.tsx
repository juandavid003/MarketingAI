import { ArrowRight, Lock, ShieldCheck } from "lucide-react";
import type { MetaPage } from "@/lib/meta";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { NetworkIcon } from "@/components/NetworkIcon";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { disconnectMeta, linkMetaPage, refreshPages } from "../actions";

export type PageOption = Pick<MetaPage, "id" | "name"> & {
  instagramUsername: string | null;
  usedBy: string | null; // another business of this owner that has this page
};

type LinkedPage = { facebookPageId: string; name: string; instagramAccountId: string | null; instagramUsername: string | null };

// Facebook + Instagram on the Conexiones page: exactly where this business's
// content goes, or the picker while no page has been chosen.
export function MetaDestinationCard({
  businessId,
  businessName,
  metaUserName,
  page,
  choosing,
  options,
  suggestedId,
  error,
}: {
  businessId: string;
  businessName: string;
  metaUserName: string | null; // null = Meta not connected
  page: LinkedPage | null;
  choosing: boolean;
  options: PageOption[];
  suggestedId: string | null;
  error: string | null;
}) {
  const connectHref = `/api/auth/meta/start?businessId=${businessId}`;

  if (!metaUserName) {
    return (
      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-medium">Conecta Facebook e Instagram</p>
          <p className="mt-1 text-sm text-muted">Después eliges cuál de tus páginas es la de {businessName}.</p>
        </div>
        <LinkButton href={connectHref} size="sm" className="shrink-0">
          Conectar
        </LinkButton>
      </Card>
    );
  }

  return (
    <Card id="meta" className="scroll-mt-20">
      {page && !choosing ? (
        <>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm text-muted">El contenido de</p>
              <p className="text-lg font-semibold">{businessName}</p>
              <p className="flex items-center gap-1.5 text-sm text-muted">
                se publica solo en <ArrowRight className="size-3.5" />
              </p>
            </div>
            <LinkButton href={`/business/${businessId}/connections?change=1#meta`} variant="secondary" size="sm">
              Cambiar página
            </LinkButton>
          </div>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            <Destination network="facebook" label="Página de Facebook" name={page.name} />
            <Destination
              network="instagram"
              label="Instagram"
              name={page.instagramAccountId ? `@${page.instagramUsername ?? "cuenta vinculada"}` : null}
            />
          </ul>
          <p className="mt-4 flex items-start gap-2 text-sm text-muted">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-green-600 dark:text-green-400" />
            <span>Tus otras páginas de Facebook e Instagram no están vinculadas a {businessName} y no reciben nada de este negocio.</span>
          </p>
        </>
      ) : (
        <>
          <p className="font-semibold">¿Cuál es la página de {businessName}?</p>
          <p className="mt-1 text-sm text-muted">
            Tu cuenta de Meta administra estas páginas. Elige una: todo lo de {businessName} se publicará solo ahí y en su
            Instagram.
            {!page && " Hasta que elijas, no se publica nada en Facebook ni Instagram."}
          </p>
          {error ? (
            <p className="mt-3 text-sm text-red-700 dark:text-red-400">No pudimos leer tus páginas de Meta: {error}</p>
          ) : options.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No encontramos páginas de Facebook administradas por esta cuenta.</p>
          ) : (
            <form action={linkMetaPage.bind(null, businessId)} className="mt-4">
              <fieldset className="space-y-2">
                <legend className="sr-only">Página de Facebook de {businessName}</legend>
                {options.map((o) => (
                  <label
                    key={o.id}
                    className={`flex items-center gap-3 rounded-xl border border-border p-3 ${
                      o.usedBy
                        ? "cursor-not-allowed bg-surface-2 opacity-70"
                        : "cursor-pointer hover:border-border-strong has-[:checked]:border-brand has-[:checked]:bg-brand-soft"
                    }`}
                  >
                    <input
                      type="radio"
                      name="pageId"
                      value={o.id}
                      required
                      disabled={o.usedBy != null}
                      defaultChecked={!o.usedBy && o.id === (page?.facebookPageId ?? suggestedId)}
                      className="size-4 shrink-0 accent-brand"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{o.name}</span>
                      <span className="block truncate text-xs text-muted">
                        {o.instagramUsername ? `Instagram: @${o.instagramUsername}` : "Sin Instagram profesional vinculado"}
                      </span>
                    </span>
                    {o.usedBy ? (
                      <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted">
                        <Lock className="size-3.5" /> Es de {o.usedBy}
                      </span>
                    ) : o.id === page?.facebookPageId ? (
                      <Badge tone="success">Actual</Badge>
                    ) : o.id === suggestedId ? (
                      <Badge tone="brand">Mismo nombre</Badge>
                    ) : null}
                  </label>
                ))}
              </fieldset>
              {page && (
                <p className="mt-3 text-xs text-muted">
                  Si cambias de página, lo que tengas programado para {page.name} no se publicará: tendrás que programarlo de nuevo.
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                <Button type="submit" size="sm">
                  Usar esta página para {businessName}
                </Button>
                {page && (
                  <LinkButton href={`/business/${businessId}/connections`} variant="ghost" size="sm">
                    Cancelar
                  </LinkButton>
                )}
              </div>
            </form>
          )}
          <p className="mt-4 text-xs text-muted">
            ¿No aparece tu página?{" "}
            <a href={connectHref} className="text-brand hover:underline">
              Vuelve a conectar Meta
            </a>{" "}
            y dale permiso.
          </p>
        </>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <p className="text-xs text-muted">Cuenta de Meta: {metaUserName}</p>
        <div className="flex gap-2">
          {page && (
            <form action={refreshPages.bind(null, businessId)}>
              <Button type="submit" variant="ghost" size="sm">
                Actualizar datos
              </Button>
            </form>
          )}
          <form action={disconnectMeta.bind(null, businessId)}>
            <ConfirmSubmit
              message={`¿Desconectar Facebook e Instagram de ${businessName}? Lo programado para esas cuentas no se publicará.`}
              className="h-8 rounded-lg px-3 text-[13px] font-semibold text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
            >
              Desconectar
            </ConfirmSubmit>
          </form>
        </div>
      </div>
    </Card>
  );
}

function Destination({ network, label, name }: { network: "facebook" | "instagram"; label: string; name: string | null }) {
  return (
    <li className={`flex items-center gap-3 rounded-xl border p-3 ${name ? "border-green-600/25 bg-green-500/5" : "border-border"}`}>
      <NetworkIcon network={network} className={`size-10 ${name ? "" : "opacity-60 grayscale"}`} />
      <div className="min-w-0">
        <p className="text-xs text-muted">{label}</p>
        <p className={`truncate text-sm ${name ? "font-semibold" : "text-muted"}`}>{name ?? "Esta página no tiene uno vinculado"}</p>
      </div>
    </li>
  );
}
