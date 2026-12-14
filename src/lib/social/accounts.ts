// TikTok and YouTube connections (PlatformAccount): OAuth start/callback
// shared by /api/auth/tiktok/* and /api/auth/youtube/*, and a fresh access
// token for each upload. Meta keeps its own flow (lib/meta.ts).

import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { businessAccessForUser, type SessionUser } from "@/lib/dal";
import { encryptToken, decryptToken } from "@/lib/crypto";
import { publicBaseUrl } from "@/lib/links";
import { PermanentPublishError } from "@/lib/publishErrors";
import type { PlatformAccount } from "@/generated/prisma/client";
import {
  tiktokConfigured,
  tiktokAuthUrl,
  exchangeTikTokCode,
  refreshTikTokToken,
  fetchTikTokUser,
  fetchCreatorInfo,
} from "./tiktok";
import { youtubeConfigured, youtubeAuthUrl, exchangeYouTubeCode, refreshYouTubeToken, fetchYouTubeChannel } from "./youtube";

export type Provider = "tiktok" | "youtube";
export const PROVIDER_NAME: Record<Provider, string> = { tiktok: "TikTok", youtube: "YouTube" };

export function providerConfigured(provider: Provider): boolean {
  return provider === "tiktok" ? tiktokConfigured() : youtubeConfigured();
}

const redirectUri = (provider: Provider) => `${publicBaseUrl()}/api/auth/${provider}/callback`;
const stateCookie = (provider: Provider) => `${provider}_oauth_state`;

function backToConnections(businessId: string | null, params: Record<string, string>, provider: Provider) {
  // Not request.url: behind Caddy it is the container address.
  const url = new URL(businessId ? `/business/${businessId}/connections` : "/start", publicBaseUrl());
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const response = NextResponse.redirect(url);
  response.cookies.delete(stateCookie(provider));
  return response;
}

// The route handler reads the session (auth.api.getSession) and passes the
// user; connecting a network is owner-only (lib/access.ts).
export async function startOAuth(request: NextRequest, provider: Provider, user: SessionUser | null): Promise<NextResponse> {
  const businessId = request.nextUrl.searchParams.get("businessId");
  if (!businessId) return NextResponse.json({ error: "Missing businessId" }, { status: 400 });
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await businessAccessForUser(user, businessId, "manage_connections"))) {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }
  if (!providerConfigured(provider)) {
    return backToConnections(businessId, { social_error: `${PROVIDER_NAME[provider]} aún no está activado en la plataforma.` }, provider);
  }

  const state = `${businessId}:${randomUUID()}`;
  const url = provider === "tiktok" ? tiktokAuthUrl(state, redirectUri(provider)) : youtubeAuthUrl(state, redirectUri(provider));
  const response = NextResponse.redirect(url);
  response.cookies.set(stateCookie(provider), state, { httpOnly: true, sameSite: "lax", maxAge: 600, path: "/" });
  return response;
}

export async function finishOAuth(request: NextRequest, provider: Provider, user: SessionUser | null): Promise<NextResponse> {
  const params = request.nextUrl.searchParams;
  const state = params.get("state");
  const code = params.get("code");
  const oauthError = params.get("error_description") ?? params.get("error");
  const businessId = state?.split(":")[0] ?? null;
  const name = PROVIDER_NAME[provider];

  if (oauthError) return backToConnections(businessId, { social_error: `${name}: ${oauthError}` }, provider);
  const cookieState = request.cookies.get(stateCookie(provider))?.value;
  if (!state || !code || !cookieState || cookieState !== state || !businessId) {
    return backToConnections(businessId, { social_error: "No se pudo verificar la solicitud de conexión." }, provider);
  }
  if (!user || !(await businessAccessForUser(user, businessId, "manage_connections"))) {
    return backToConnections(null, { social_error: "Negocio no encontrado." }, provider);
  }

  try {
    let data: Omit<PlatformAccount, "id" | "businessId" | "provider" | "createdAt" | "updatedAt">;
    if (provider === "tiktok") {
      const token = await exchangeTikTokCode(code, redirectUri(provider));
      const user = await fetchTikTokUser(token.access_token);
      const creator = await fetchCreatorInfo(token.access_token).catch(() => null);
      data = {
        externalId: token.open_id || user.openId,
        displayName: creator?.creator_nickname || user.displayName,
        handle: creator?.creator_username ?? null,
        avatarUrl: user.avatarUrl,
        accessToken: encryptToken(token.access_token),
        refreshToken: encryptToken(token.refresh_token),
        tokenExpiresAt: new Date(Date.now() + token.expires_in * 1000),
        scopes: token.scope,
      };
    } else {
      const token = await exchangeYouTubeCode(code, redirectUri(provider));
      const channel = await fetchYouTubeChannel(token.access_token);
      data = {
        externalId: channel.id,
        displayName: channel.title,
        handle: channel.handle,
        avatarUrl: channel.avatarUrl,
        accessToken: encryptToken(token.access_token),
        refreshToken: token.refresh_token ? encryptToken(token.refresh_token) : null,
        tokenExpiresAt: new Date(Date.now() + token.expires_in * 1000),
        scopes: token.scope ?? null,
      };
    }
    await prisma.platformAccount.upsert({
      where: { businessId_provider: { businessId, provider } },
      create: { businessId, provider, ...data },
      update: data,
    });
    await audit({ action: `${provider}.connected`, actor: user, businessId, details: { account: data.displayName } });
    return backToConnections(businessId, { social_connected: provider }, provider);
  } catch (err) {
    const message = err instanceof Error ? err.message : `Error desconocido al conectar ${name}.`;
    return backToConnections(businessId, { social_error: message }, provider);
  }
}

// A valid access token, refreshed (and saved) when it expires in < 5 min.
export async function freshAccessToken(account: PlatformAccount): Promise<string> {
  if (account.tokenExpiresAt && account.tokenExpiresAt.getTime() - Date.now() > 5 * 60_000) {
    return decryptToken(account.accessToken);
  }
  if (!account.refreshToken) {
    throw new PermanentPublishError(`La sesión de ${PROVIDER_NAME[account.provider as Provider]} venció. Vuelve a conectarla.`);
  }
  const refresh = decryptToken(account.refreshToken);
  const token = account.provider === "tiktok" ? await refreshTikTokToken(refresh) : await refreshYouTubeToken(refresh);
  await prisma.platformAccount.update({
    where: { id: account.id },
    data: {
      accessToken: encryptToken(token.access_token),
      tokenExpiresAt: new Date(Date.now() + token.expires_in * 1000),
      ...(token.refresh_token ? { refreshToken: encryptToken(token.refresh_token) } : {}),
    },
  });
  return token.access_token;
}
