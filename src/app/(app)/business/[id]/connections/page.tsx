import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/dal";
import { can } from "@/lib/access";
import { ADS_ENABLED } from "@/lib/features";
import { decryptToken } from "@/lib/crypto";
import { fetchAdAccounts, fetchPages, type AdAccount } from "@/lib/meta";
import { pagesUsedElsewhere, suggestPageId } from "@/lib/metaPages";
import { PageHeader } from "@/components/ui/PageHeader";
import { providerConfigured, PROVIDER_NAME, type Provider } from "@/lib/social/accounts";
import { PlatformAccountCard } from "./PlatformAccountCard";
import { ConnectedApps, type AppStatus } from "./ConnectedApps";
import { MetaDestinationCard, type PageOption } from "./MetaDestinationCard";
import { Notice, AdAccountCard, AiSettingsCard, OwnerOnlyNotice } from "@/components/business/sections";

export default async function ConnectionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ connected?: string; linked?: string; change?: string; meta_error?: string; ad_error?: string; social_connected?: string; social_error?: string }>;
}) {
  const { id } = await params;
  const {
    connected,
    linked,
    change,
    meta_error: metaError,
    ad_error: adError,
    social_connected: socialConnected,
    social_error: socialError,
  } = await searchParams;
  const { business, role } = await requireBusinessAccess(id);
  if (!can(role, "manage_connections")) {
    return <OwnerOnlyNotice title="Conexiones" what="La conexión con Facebook, Instagram, TikTok y YouTube" />;
  }
  const connection = await prisma.socialConnection.findUnique({
    where: { businessId: id },
    include: { pages: true, adAccount: true },
  });
  const accounts = await prisma.platformAccount.findMany({ where: { businessId: id } });
  const accountOf = (p: Provider) => accounts.find((a) => a.provider === p) ?? null;

  const metaHref = `/api/auth/meta/start?businessId=${id}`;
  const page = connection?.pages[0] ?? null;
  // The account's pages are read live only to pick one; they aren't stored.
  const choosing = connection != null && (!page || change === "1");
  let options: PageOption[] = [];
  let pagesError: string | null = null;
  if (connection && choosing) {
    try {
      const [available, used] = await Promise.all([
        fetchPages(decryptToken(connection.accessToken)),
        pagesUsedElsewhere(business.userId, id),
      ]);
      options = available.map((p) => ({
        id: p.id,
        name: p.name,
        instagramUsername: p.instagram_business_account?.username ?? null,
        usedBy: used.get(p.id) ?? null,
      }));
    } catch (err) {
      pagesError = err instanceof Error ? err.message : "Error desconocido.";
    }
  }
  const metaAction = connection
    ? { connectHref: `/business/${id}/connections?change=1#meta`, connectLabel: "Elegir página" }
    : { connectHref: metaHref };
  const tiktok = accountOf("tiktok");
  const youtube = accountOf("youtube");
  const apps: AppStatus[] = [
    {
      network: "facebook",
      name: "Facebook",
      account: page?.name ?? null,
      ...metaAction,
    },
    {
      network: "instagram",
      name: "Instagram",
      account: page?.instagramAccountId ? `@${page.instagramUsername ?? page.name}` : null,
      ...metaAction,
    },
    {
      network: "tiktok",
      name: "TikTok",
      account: tiktok ? (tiktok.handle ? `@${tiktok.handle}` : tiktok.displayName) : null,
      connectHref: providerConfigured("tiktok") ? `/api/auth/tiktok/start?businessId=${id}` : null,
    },
    {
      network: "youtube",
      name: "YouTube Shorts",
      account: youtube ? youtube.displayName : null,
      connectHref: providerConfigured("youtube") ? `/api/auth/youtube/start?businessId=${id}` : null,
    },
  ];

  let availableAdAccounts: AdAccount[] = [];
  let adAccountsError: string | null = null;
  if (ADS_ENABLED && connection && !connection.adAccount) {
    try {
      availableAdAccounts = await fetchAdAccounts(decryptToken(connection.accessToken));
    } catch (err) {
      adAccountsError = err instanceof Error ? err.message : "No se pudieron leer las cuentas publicitarias.";
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <PageHeader
        eyebrow={business.name}
        title="Conexiones"
        description={`Cuentas conectadas a ${business.name}. Cada negocio tiene sus propias conexiones.`}
      />
      <div className="space-y-2">
        {connection && !page && (
          <Notice tone="warning">Falta un paso: elige cuál de tus páginas es la de {business.name}.</Notice>
        )}
        {page && (connected === "1" || linked === "1") && (
          <Notice tone="success">
            Listo. {business.name} publica solo en {page.name}
            {page.instagramUsername ? ` y @${page.instagramUsername}` : ""}.
          </Notice>
        )}
        {metaError && <Notice tone="danger">No se pudo conectar con Meta: {metaError}</Notice>}
        {adError && <Notice tone="danger">{adError}</Notice>}
        {(socialConnected === "tiktok" || socialConnected === "youtube") && (
          <Notice tone="success">Conectaste {PROVIDER_NAME[socialConnected]} correctamente.</Notice>
        )}
        {socialError && <Notice tone="danger">{socialError}</Notice>}
      </div>
      <div className="mt-4 space-y-4">
        <ConnectedApps apps={apps} />
        <MetaDestinationCard
          businessId={id}
          businessName={business.name}
          metaUserName={connection?.metaUserName ?? null}
          page={page}
          choosing={choosing}
          options={options}
          suggestedId={suggestPageId(options.filter((o) => !o.usedBy), business.name)}
          error={pagesError}
        />
        {(["tiktok", "youtube"] as const).map((p) => (
          <PlatformAccountCard key={p} businessId={id} provider={p} account={accountOf(p)} configured={providerConfigured(p)} />
        ))}
        {ADS_ENABLED && connection && (
          <AdAccountCard
            businessId={id}
            adAccount={connection.adAccount}
            availableAccounts={availableAdAccounts}
            error={adAccountsError}
          />
        )}
        <AiSettingsCard businessId={id} configured={business.aiApiKeyEncrypted != null} />
      </div>
    </main>
  );
}
