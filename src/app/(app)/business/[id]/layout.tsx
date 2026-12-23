import { prisma } from "@/lib/prisma";
import { CostUnitProvider } from "@/components/ui/CostUnit";

// Only decides the unit of AI costs; each page checks access on its own.
export default async function BusinessLayout({ children, params }: LayoutProps<"/business/[id]">) {
  const { id } = await params;
  const business = await prisma.business.findUnique({ where: { id }, select: { user: { select: { role: true } } } });
  return <CostUnitProvider usd={business?.user.role === "admin"}>{children}</CostUnitProvider>;
}
