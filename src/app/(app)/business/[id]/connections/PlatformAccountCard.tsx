import { CheckCircle2 } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button, LinkButton } from "@/components/ui/Button";
import { disconnectPlatform } from "../platform-actions";

const INFO = {
  tiktok: {
    name: "TikTok",
    pitch: "Publica y programa tus videos verticales directo en tu cuenta de TikTok.",
    mark: "bg-black text-white dark:bg-white dark:text-black",
    letter: "T",
  },
  youtube: {
    name: "YouTube Shorts",
    pitch: "Sube tus reels como Shorts a tu canal, con título y descripción adaptados.",
    mark: "bg-red-600 text-white",
    letter: "▶",
  },
} as const;

// One network (TikTok or YouTube) on the Conexiones page.
export function PlatformAccountCard({
  businessId,
  provider,
  account,
  configured,
}: {
  businessId: string;
  provider: "tiktok" | "youtube";
  account: { displayName: string; handle: string | null; avatarUrl: string | null } | null;
  configured: boolean;
}) {
  const info = INFO[provider];
  return (
    <Card className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3">
        {account?.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={account.avatarUrl} alt="" className="size-10 shrink-0 rounded-full object-cover" />
        ) : (
          <span className={`grid size-10 shrink-0 place-items-center rounded-full text-sm font-bold ${info.mark}`}>{info.letter}</span>
        )}
        <div className="min-w-0">
          {account ? (
            <>
              <p className="flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="size-4 text-green-600 dark:text-green-400" />
                {info.name} · {account.displayName}
              </p>
              <p className="mt-0.5 text-sm text-muted">
                {account.handle ? `@${account.handle} · ` : ""}Listo para publicar desde Publicaciones.
              </p>
            </>
          ) : (
            <>
              <p className="font-medium">Conecta {info.name}</p>
              <p className="mt-0.5 text-sm text-muted">
                {configured ? info.pitch : `${info.pitch} Lo estamos activando en la plataforma.`}
              </p>
            </>
          )}
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        {account && (
          <form action={disconnectPlatform.bind(null, businessId, provider)}>
            <Button type="submit" variant="secondary" size="sm">
              Desconectar
            </Button>
          </form>
        )}
        {configured ? (
          <LinkButton href={`/api/auth/${provider}/start?businessId=${businessId}`} size="sm" variant={account ? "secondary" : "primary"}>
            {account ? "Reconectar" : "Conectar"}
          </LinkButton>
        ) : (
          <Button size="sm" variant="secondary" disabled>
            Próximamente
          </Button>
        )}
      </div>
    </Card>
  );
}
