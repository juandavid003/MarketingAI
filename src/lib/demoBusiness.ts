import "server-only";
import { prisma } from "@/lib/prisma";
import { newSlug } from "@/lib/links";

// "Negocio de demostración": a fictional dental clinic with competitors, a tracked
// link, a promo code and some leads, so a new pilot user can walk through
// every module before loading their own data. Everything is invented and the
// business is flagged isDemo (labeled "(demo)" in the sidebar); it never has
// a social connection, so nothing can be published from it. The user can
// delete it like any other business's data, or simply ignore it.

const DAY = 86_400_000;

export async function createDemoBusiness(userId: string): Promise<string> {
  const existing = await prisma.business.findFirst({ where: { userId, isDemo: true }, select: { id: true } });
  if (existing) return existing.id;

  const now = Date.now();
  const ago = (days: number) => new Date(now - days * DAY);

  const business = await prisma.business.create({
    data: {
      userId,
      isDemo: true,
      name: "Clínica Dental Sonrisa (demo)",
      industry: "Odontología / Salud dental",
      description:
        "Clínica dental de barrio: limpieza, blanqueamiento y ortodoncia. Negocio ficticio para explorar la app.",
      targetAudience: "Familias y oficinistas del sector, 25–45 años, que quieren cuidar su sonrisa.",
      location: "Quito, Ecuador",
      avgTicket: 35,
      objective: "Conseguir más citas de limpieza dental",
      valueProposition: "Citas puntuales, precios claros y revisión incluida en cada limpieza.",
      brandTone: "Cercano, claro y profesional",
      brandColors: "#2F7F8F, #1E3A8A",
      mainPlatforms: ["instagram", "facebook", "tiktok"],
      preferredCtas: "Escríbenos por WhatsApp y agenda tu cita",
      whatsapp: "+593 99 000 0000",
      conversionGoal: "Cita confirmada por WhatsApp",
      products: {
        create: [{ name: "Limpieza dental" }, { name: "Blanqueamiento" }, { name: "Ortodoncia" }],
      },
      competitors: {
        create: [
          {
            name: "Dental del Parque (ficticia)",
            posts: {
              create: [
                {
                  source: "manual",
                  caption: "¿Sabes qué pasa en una consulta de ortodoncia? Te mostramos el proceso 👇",
                  mediaType: "REELS",
                  likeCount: 412,
                  commentsCount: 38,
                  postedAt: ago(6),
                  notes: "Hook de curiosidad + proceso detrás de cámaras",
                },
                {
                  source: "manual",
                  caption: "Promo de fin de mes: 20% en blanqueamiento los jueves.",
                  mediaType: "IMAGE",
                  likeCount: 96,
                  commentsCount: 7,
                  postedAt: ago(12),
                  notes: "Oferta directa, poco engagement",
                },
              ],
            },
          },
          {
            name: "Odontología Norte (ficticia)",
            posts: {
              create: [
                {
                  source: "manual",
                  caption: "3 errores que cometes al cepillarte (el #2 lo hace todo el mundo)",
                  mediaType: "REELS",
                  likeCount: 655,
                  commentsCount: 74,
                  postedAt: ago(4),
                  notes: "Formato lista educativa, muchos comentarios",
                },
              ],
            },
          },
        ],
      },
      promoCodes: { create: [{ code: "SONRISA10", description: "10% en limpieza dental (demo)" }] },
    },
  });

  const link = await prisma.trackedLink.create({
    data: {
      businessId: business.id,
      slug: newSlug(),
      label: "Bio de Instagram → WhatsApp (demo)",
      destinationUrl: "https://example.com/",
      utmSource: "instagram",
      utmMedium: "social",
      utmCampaign: "limpieza-dental",
      clicks: {
        create: Array.from({ length: 23 }, (_, i) => ({
          device: i % 4 === 0 ? "desktop" : "mobile",
          referrerHost: i % 3 === 0 ? null : "instagram.com",
          createdAt: ago(i % 14),
        })),
      },
    },
  });
  const promo = await prisma.promoCode.findFirstOrThrow({ where: { businessId: business.id } });

  await prisma.lead.createMany({
    data: [
      { name: "Paciente A (demo)", source: "tracked_link", trackedLinkId: link.id, status: "won", value: 35, attribution: "high", occurredAt: ago(2) },
      { name: "Paciente B (demo)", source: "promo_code", promoCodeId: promo.id, status: "won", value: 28, attribution: "high", occurredAt: ago(5) },
      { name: "Paciente C (demo)", source: "whatsapp", status: "contacted", attribution: "low", occurredAt: ago(1) },
      { name: "Paciente D (demo)", source: "instagram", status: "qualified", value: 40, attribution: "low", occurredAt: ago(8) },
      { name: "Paciente E (demo)", source: "walk_in", status: "lost", attribution: "low", occurredAt: ago(10) },
    ].map((lead) => ({ ...lead, businessId: business.id })),
  });

  return business.id;
}
