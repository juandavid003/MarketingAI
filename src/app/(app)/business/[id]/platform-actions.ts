"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireBusinessAccess } from "@/lib/dal";
import { audit } from "@/lib/audit";

// TikTok / YouTube: forget the tokens. Scheduled jobs to that account fail
// with "ya no está conectada" (lib/jobs/publishJobs.ts).
export async function disconnectPlatform(businessId: string, provider: "tiktok" | "youtube") {
  const { user } = await requireBusinessAccess(businessId, "manage_connections");
  const { count } = await prisma.platformAccount.deleteMany({ where: { businessId, provider } });
  if (count > 0) await audit({ action: `${provider}.disconnected`, actor: user, businessId });
  revalidatePath(`/business/${businessId}`, "layout");
}
