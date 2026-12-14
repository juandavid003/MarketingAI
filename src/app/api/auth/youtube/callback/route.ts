import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import type { SessionUser } from "@/lib/dal";
import { finishOAuth } from "@/lib/social/accounts";

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  return finishOAuth(request, "youtube", (session?.user as SessionUser | undefined) ?? null);
}
