"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/dal";
import { audit } from "@/lib/audit";
import { encryptSecret, decryptSecret, encryptToken, decryptToken } from "@/lib/crypto";
import { generateCampaign, generateStoryboard, generateImagePrompt, type GeneratedCampaign } from "@/lib/ai";
import { businessClaude } from "@/lib/claude";
import { resolveClaudeModel } from "@/lib/aiUsage";
import { CLAUDE_AUTO, CLAUDE_CHOICES } from "@/lib/aiCatalog";
import { generateHiggsfieldImage } from "@/lib/higgsfieldImage";
import { campaignLearnings } from "@/lib/growthMemory";
import { fetchPages, publishPagePhoto } from "@/lib/meta";
import { toAiBusiness } from "@/lib/businessContext";
import { generatePlaceholderImage } from "@/lib/placeholderImage";
import { checkAnthropicKey } from "@/lib/keyCheck";
import { storageKey, localPath, ensureParentDir, saveBuffer, readStored } from "@/lib/storage";

export async function disconnectMeta(businessId: string) {
  const { user } = await requireBusinessAccess(businessId, "manage_connections");
  const { count } = await prisma.socialConnection.deleteMany({ where: { businessId } });
  if (count > 0) await audit({ action: "meta.disconnected", actor: user, businessId });
  revalidatePath(`/business/${businessId}`, "layout");
}

export async function refreshPages(businessId: string) {
  await requireBusinessAccess(businessId, "manage_connections");
  const connection = await prisma.socialConnection.findUnique({ where: { businessId } });
  if (!connection) return;

  const pages = await fetchPages(decryptToken(connection.accessToken));

  await prisma.$transaction([
    prisma.socialPage.deleteMany({ where: { connectionId: connection.id } }),
    prisma.socialPage.createMany({
      data: pages.map((page) => ({
        connectionId: connection.id,
        facebookPageId: page.id,
        name: page.name,
        pageAccessToken: encryptToken(page.access_token),
        instagramAccountId: page.instagram_business_account?.id,
        instagramUsername: page.instagram_business_account?.username,
      })),
    }),
  ]);

  revalidatePath(`/business/${businessId}`, "layout");
}

export type AiSettingsState = {
  error?: string;
  success?: boolean;
  warning?: string;
};

// The business's Claude key. Checked with a free, read-only call before
// saving.
export async function saveAiSettings(
  businessId: string,
  _prevState: AiSettingsState,
  formData: FormData
): Promise<AiSettingsState> {
  const { user } = await requireBusinessAccess(businessId, "manage_settings");

  const apiKey = formData.get("key") ?? formData.get("apiKey");
  if (typeof apiKey !== "string" || apiKey.trim().length < 10) {
    return { error: "Pega tu API key de Claude." };
  }
  const trimmed = apiKey.trim();
  if (!trimmed.startsWith("sk-ant-")) {
    return { error: 'Las API keys de Claude (Anthropic) empiezan con "sk-ant-". Verifica que copiaste la key correcta.' };
  }

  // The model is chosen apart (saveClaudeModel); the key keeps the choice.
  const current = await prisma.business.findUnique({ where: { id: businessId }, select: { aiModel: true } });
  const check = await checkAnthropicKey(trimmed, resolveClaudeModel(current?.aiModel));
  if (check.status === "invalid") return { error: check.message };

  await prisma.business.update({
    where: { id: businessId },
    data: { aiApiKeyEncrypted: encryptSecret(trimmed), aiConfiguredAt: new Date() },
  });
  await audit({ action: "ai_key.updated", actor: user, businessId, details: { provider: "anthropic" } });

  revalidatePath(`/business/${businessId}`, "layout");
  return { success: true, warning: check.status === "unknown" ? check.message : undefined };
}

// Which Claude does the work: "auto" (each task on the model that gives the
// best result for its cost) or one model for everything (lib/aiCatalog.ts).
export async function saveClaudeModel(businessId: string, formData: FormData) {
  const { user } = await requireBusinessAccess(businessId, "manage_settings");
  const raw = String(formData.get("model") ?? "").trim();
  const model = !raw || raw === CLAUDE_AUTO ? null : CLAUDE_CHOICES.some((c) => c.id === raw) ? raw : undefined;
  if (model === undefined) return;
  await prisma.business.update({ where: { id: businessId }, data: { aiModel: model } });
  await audit({ action: "ai_model.updated", actor: user, businessId, details: { model: model ?? "auto" } });
  revalidatePath(`/business/${businessId}`, "layout");
}

export async function clearAiSettings(businessId: string) {
  const { user } = await requireBusinessAccess(businessId, "manage_settings");
  await audit({ action: "ai_key.cleared", actor: user, businessId });
  await prisma.business.update({
    where: { id: businessId },
    data: { aiApiKeyEncrypted: null, aiModel: null, aiConfiguredAt: null },
  });
  revalidatePath(`/business/${businessId}`, "layout");
}

// Monthly spending caps (USD) for each of the client's own accounts.
// Empty = no cap.
export async function saveUsageCaps(businessId: string, formData: FormData) {
  const { user } = await requireBusinessAccess(businessId, "manage_settings");
  const parse = (name: string): number | null => {
    const raw = String(formData.get(name) ?? "").replace(",", ".").trim();
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
  };
  const caps = { claudeMonthlyCapUsd: parse("claudeCap"), higgsfieldMonthlyCapUsd: parse("higgsfieldCap") };
  await prisma.business.update({ where: { id: businessId }, data: caps });
  await audit({ action: "usage_caps.updated", actor: user, businessId, details: caps });
  revalidatePath(`/business/${businessId}`, "layout");
}

export async function createCampaign(
  businessId: string,
  insightTitle: string,
  insightSummary: string
) {
  await requireBusinessAccess(businessId);

  const business = await prisma.business.findUnique({
    where: { id: businessId },
    include: { products: true },
  });
  if (!business) {
    redirect("/");
  }

  assertAiConfigured(businessId, business, "crear una campaña");

  let campaignId: string;

  try {
    const { content, resolvedModel } = await generateCampaign({
      ai: claudeOf(business),
      business: toAiBusiness(business),
      insightSummary,
      learnings: await campaignLearnings(businessId),
    });

    const campaign = await prisma.campaign.create({
      data: {
        businessId,
        title: insightTitle,
        sourceInsight: insightSummary,
        provider: "anthropic",
        model: resolvedModel,
        content: JSON.stringify(content),
      },
    });
    campaignId = campaign.id;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error al generar la campaña.";
    redirect(`/business/${businessId}/campaigns?campaign_error=${encodeURIComponent(message)}`);
  }

  redirect(`/business/${businessId}/campaigns/${campaignId}`);
}

export async function createCampaignFromObjective(businessId: string, formData: FormData) {
  await requireBusinessAccess(businessId);

  const goalRaw = formData.get("goal");
  const goal = typeof goalRaw === "string" ? goalRaw.trim() : "";

  if (goal.length < 5) {
    redirect(
      `/business/${businessId}/campaigns?campaign_error=${encodeURIComponent(
        "Describe con un poco más de detalle qué quieres lograr."
      )}`
    );
  }

  const business = await prisma.business.findUnique({
    where: { id: businessId },
    include: { products: true },
  });

  if (!business) {
    redirect("/");
  }

  assertAiConfigured(businessId, business, "crear una campaña");

  let campaignId: string;

  try {
    const { content, resolvedModel } = await generateCampaign({
      ai: claudeOf(business),
      business: toAiBusiness(business),
      insightSummary: goal,
      briefKind: "goal",
      learnings: await campaignLearnings(businessId),
    });

    const campaign = await prisma.campaign.create({
      data: {
        businessId,
        title: goal.length > 60 ? `${goal.slice(0, 60)}…` : goal,
        sourceInsight: goal,
        provider: "anthropic",
        model: resolvedModel,
        content: JSON.stringify(content),
      },
    });
    campaignId = campaign.id;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error al generar la campaña.";
    redirect(`/business/${businessId}/campaigns?campaign_error=${encodeURIComponent(message)}`);
  }

  redirect(`/business/${businessId}/campaigns/${campaignId}`);
}

export async function createStoryboard(
  businessId: string,
  campaignId: string,
  contentIndex: number
) {
  await requireBusinessAccess(businessId);

  const [business, campaign] = await Promise.all([
    prisma.business.findUnique({ where: { id: businessId }, include: { products: true } }),
    prisma.campaign.findUnique({ where: { id: campaignId } }),
  ]);

  if (!business || !campaign || campaign.businessId !== businessId) {
    redirect(`/business/${businessId}`);
  }

  assertAiConfigured(businessId, business, "generar un guion");

  let campaignContent: GeneratedCampaign;
  try {
    campaignContent = JSON.parse(campaign.content) as GeneratedCampaign;
  } catch {
    redirect(
      `/business/${businessId}/campaigns/${campaignId}?storyboard_error=${encodeURIComponent(
        "No se pudo leer el contenido de esta campaña."
      )}`
    );
  }

  const item = campaignContent.contenido[contentIndex];
  if (!item) {
    redirect(
      `/business/${businessId}/campaigns/${campaignId}?storyboard_error=${encodeURIComponent(
        "Esa pieza de contenido ya no existe."
      )}`
    );
  }

  let storyboardId: string;

  try {
    const { content, resolvedModel } = await generateStoryboard({
      ai: claudeOf(business),
      business: toAiBusiness(business),
      concepto: campaignContent.concepto,
      oferta: campaignContent.oferta,
      cta: campaignContent.cta,
      hook: item.hook,
      formato: item.formato,
    });

    const storyboard = await prisma.storyboard.create({
      data: {
        campaignId,
        contentIndex,
        hook: item.hook,
        format: item.formato,
        provider: "anthropic",
        model: resolvedModel,
        scenes: JSON.stringify(content),
      },
    });
    storyboardId = storyboard.id;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error al generar el guion.";
    redirect(`/business/${businessId}/campaigns/${campaignId}?storyboard_error=${encodeURIComponent(message)}`);
  }

  redirect(`/business/${businessId}/campaigns/${campaignId}/storyboards/${storyboardId}`);
}

export async function createCampaignImage(
  businessId: string,
  campaignId: string,
  contentIndex: number
) {
  await requireBusinessAccess(businessId);

  const [business, campaign] = await Promise.all([
    prisma.business.findUnique({ where: { id: businessId }, include: { products: true } }),
    prisma.campaign.findUnique({ where: { id: campaignId } }),
  ]);

  if (!business || !campaign || campaign.businessId !== businessId) {
    redirect(`/business/${businessId}`);
  }

  assertAiConfigured(businessId, business, "generar una imagen");

  // Claude writes the image prompt; Higgsfield draws it. Without a
  // Higgsfield key, a local text-on-background placeholder (ffmpeg) keeps the
  // rest of the pipeline (review → publish) usable — clearly marked as such,
  // never passed off as AI.

  let campaignContent: GeneratedCampaign;
  try {
    campaignContent = JSON.parse(campaign.content) as GeneratedCampaign;
  } catch {
    redirect(
      `/business/${businessId}/campaigns/${campaignId}?image_error=${encodeURIComponent(
        "No se pudo leer el contenido de esta campaña."
      )}`
    );
  }

  const item = campaignContent.contenido[contentIndex];
  if (!item) {
    redirect(
      `/business/${businessId}/campaigns/${campaignId}?image_error=${encodeURIComponent(
        "Esa pieza de contenido ya no existe."
      )}`
    );
  }

  try {
    const { imagePrompt } = await generateImagePrompt({
      ai: claudeOf(business),
      business: toAiBusiness(business),
      concepto: campaignContent.concepto,
      oferta: campaignContent.oferta,
      hook: item.hook,
      formato: item.formato,
    });

    let imageKey = storageKey(businessId, "campaign-images", `${campaignId}-${contentIndex}-${Date.now()}.png`);

    let provider: string;
    let model: string;

    if (business.higgsfieldApiKeyEncrypted) {
      const image = await generateHiggsfieldImage({
        businessId,
        apiKey: decryptSecret(business.higgsfieldApiKeyEncrypted),
        prompt: imagePrompt,
        aspectRatio: /historia|story|reel/i.test(item.formato) ? "9:16" : "4:3",
      });
      imageKey = imageKey.replace(/\.png$/, `.${image.extension}`);
      await saveBuffer(imageKey, image.data);
      provider = "higgsfield";
      model = image.model;
    } else {
      await ensureParentDir(imageKey);
      await generatePlaceholderImage(`${item.hook}\n\n${campaignContent.oferta}`, localPath(imageKey));
      provider = "placeholder";
      model = "ffmpeg-drawtext";
    }

    await prisma.campaignImage.create({
      data: {
        campaignId,
        contentIndex,
        prompt: imagePrompt,
        imagePath: imageKey,
        provider,
        model,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error al generar la imagen.";
    redirect(`/business/${businessId}/campaigns/${campaignId}?image_error=${encodeURIComponent(message)}`);
  }

  redirect(`/business/${businessId}/campaigns/${campaignId}`);
}

export async function publishCampaignImage(
  businessId: string,
  campaignId: string,
  contentIndex: number,
  formData: FormData
) {
  const { user } = await requireBusinessAccess(businessId);

  const facebookPageId = formData.get("pageId");
  if (typeof facebookPageId !== "string" || facebookPageId.length === 0) {
    redirect(
      `/business/${businessId}/campaigns/${campaignId}?publish_error=${encodeURIComponent(
        "Selecciona una página para publicar."
      )}`
    );
  }

  const [campaign, page] = await Promise.all([
    prisma.campaign.findUnique({
      where: { id: campaignId },
      include: { images: { where: { contentIndex } } },
    }),
    prisma.socialPage.findFirst({
      where: { facebookPageId, connection: { businessId } },
    }),
  ]);

  if (!campaign || campaign.businessId !== businessId) {
    redirect(`/business/${businessId}`);
  }
  if (!page) {
    redirect(
      `/business/${businessId}/campaigns/${campaignId}?publish_error=${encodeURIComponent(
        "No se encontró esa página conectada."
      )}`
    );
  }

  const image = campaign.images[0];
  if (!image) {
    redirect(
      `/business/${businessId}/campaigns/${campaignId}?publish_error=${encodeURIComponent(
        "Genera una imagen para esta pieza antes de publicar."
      )}`
    );
  }

  let campaignContent: GeneratedCampaign;
  try {
    campaignContent = JSON.parse(campaign.content) as GeneratedCampaign;
  } catch {
    redirect(
      `/business/${businessId}/campaigns/${campaignId}?publish_error=${encodeURIComponent(
        "No se pudo leer el contenido de esta campaña."
      )}`
    );
  }

  const item = campaignContent.contenido[contentIndex];
  const caption = [item?.hook, campaignContent.oferta, campaignContent.cta]
    .filter(Boolean)
    .join("\n\n");

  try {
    const imageBuffer = await readStored(image.imagePath);

    const { postId, permalinkUrl } = await publishPagePhoto(
      page.facebookPageId,
      decryptToken(page.pageAccessToken),
      imageBuffer,
      caption
    );

    await prisma.publishedPost.create({
      data: {
        campaignId,
        contentIndex,
        facebookPageId: page.facebookPageId,
        pageName: page.name,
        facebookPostId: postId,
        permalinkUrl,
        message: caption,
      },
    });
    await audit({
      action: "publish.now",
      actor: user,
      businessId,
      target: campaignId,
      details: { platform: "facebook", kind: "image", page: page.name, permalink: permalinkUrl },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error al publicar en Facebook.";
    redirect(`/business/${businessId}/campaigns/${campaignId}?publish_error=${encodeURIComponent(message)}`);
  }

  redirect(`/business/${businessId}/campaigns/${campaignId}`);
}

// Competitor actions live in competitor-actions.ts.

// Features that need the business's own AI key send the owner to Settings,
// where the reason is shown (?error=).
function assertAiConfigured<B extends { aiApiKeyEncrypted: string | null }>(
  businessId: string,
  business: B,
  what: string
): asserts business is B & { aiApiKeyEncrypted: string } {
  if (!business.aiApiKeyEncrypted) {
    redirect(`/business/${businessId}/settings?error=${encodeURIComponent(`Agrega tu API key de Claude antes de ${what}.`)}`);
  }
}

function claudeOf(business: { id: string; aiApiKeyEncrypted: string; aiModel: string | null }) {
  return businessClaude(business)!;
}
