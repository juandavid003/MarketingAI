import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/dal";
import { can } from "@/lib/access";
import { ADS_ENABLED } from "@/lib/features";
import { decryptToken } from "@/lib/crypto";
import { fetchAdAccounts, type AdAccount } from "@/lib/meta";
import { PageHeader } from "@/components/ui/PageHeader";
import { providerConfigured, PROVIDER_NAME, type Provider } from "@/lib/social/accounts";
import { PlatformAccountCard } from "./PlatformAccountCard";
import { ConnectedApps, type AppStatus } from "./ConnectedApps";
import { Notice, ConnectionCard, AdAccountCard, AiSettingsCard, OwnerOnlyNotice } from "@/components/business/sections";

export default async function ConnectionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ connected?: string; meta_error?: string; ad_error?: string; social_connected?: string; social_error?: string }>;
}) {
  const { id } = await params;
  const {
    connected,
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
  const igPages = connection?.pages.filter((p) => p.instagramUsername) ?? [];
  const tiktok = accountOf("tiktok");
  const youtube = accountOf("youtube");
  const apps: AppStatus[] = [
    {
      network: "facebook",
      name: "Facebook",
      account: connection?.pages.length ? connection.pages.map((p) => p.name).join(", ") : null,
      connectHref: metaHref,
    },
    {
      network: "instagram",
      name: "Instagram",
      account: igPages.length ? igPages.map((p) => `@${p.instagramUsername}`).join(", ") : null,
      connectHref: metaHref,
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
        {connected === "1" && <Notice tone="success">Conectaste tu cuenta de Meta correctamente.</Notice>}
        {metaError && <Notice tone="danger">No se pudo conectar con Meta: {metaError}</Notice>}
        {adError && <Notice tone="danger">{adError}</Notice>}
        {(socialConnected === "tiktok" || socialConnected === "youtube") && (
          <Notice tone="success">Conectaste {PROVIDER_NAME[socialConnected]} correctamente.</Notice>
        )}
        {socialError && <Notice tone="danger">{socialError}</Notice>}
      </div>
      <div className="mt-4 space-y-4">
        <ConnectedApps apps={apps} />
        <ConnectionCard business={{ id, socialConnection: connection }} />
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
