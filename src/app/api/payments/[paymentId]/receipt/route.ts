import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readStored } from "@/lib/storage";

const TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf" };

// A transfer receipt: for the platform admin (to approve it) and the
// business's owner. Not through /api/files: an unpaid business is closed
// there, and the admin isn't a member of clients' businesses.
export async function GET(request: NextRequest, { params }: { params: Promise<{ paymentId: string }> }) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return new NextResponse("Unauthorized", { status: 401 });
  const { paymentId } = await params;
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    select: { receiptPath: true, business: { select: { userId: true } } },
  });
  const user = session.user as { id: string; role?: string };
  if (!payment?.receiptPath || (user.role !== "admin" && payment.business.userId !== user.id)) {
    return new NextResponse("Not found", { status: 404 });
  }
  const data = await readStored(payment.receiptPath).catch(() => null);
  if (!data) return new NextResponse("Not found", { status: 404 });
  const ext = payment.receiptPath.split(".").pop() ?? "";
  return new NextResponse(new Uint8Array(data), {
    headers: {
      "Content-Type": TYPES[ext] ?? "application/octet-stream",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
