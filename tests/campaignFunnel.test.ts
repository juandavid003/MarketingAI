import { describe, expect, it } from "vitest";
import { funnelStep, conversionRate, goalSuggestions, type CampaignFunnel } from "@/lib/campaignFunnel";
import { validateOpportunities, buildOpportunitiesPrompt } from "@/lib/opportunities";

const empty: CampaignFunnel = { pieces: 0, planned: 0, published: 0, links: 0, clicks: 0, leads: 0, won: 0, value: 0 };

describe("campaign funnel", () => {
  it("walks a campaign through the four stages with a concrete next step", () => {
    expect(funnelStep(empty, "c1")).toMatchObject({ stage: 2, href: "campaigns/c1" });
    expect(funnelStep({ ...empty, pieces: 2 }, "c1")).toMatchObject({ stage: 3, href: "links" });
    expect(funnelStep({ ...empty, pieces: 2, links: 1 }, "c1")).toMatchObject({ stage: 3, href: "calendar" });
    expect(funnelStep({ ...empty, pieces: 2, links: 1, published: 3 }, "c1")).toMatchObject({ stage: 4, href: "leads" });
    expect(funnelStep({ ...empty, pieces: 2, links: 1, published: 3, clicks: 40 }, "c1")).toMatchObject({ stage: 4, href: "results" });
    expect(funnelStep({ ...empty, pieces: 2, links: 1, published: 3, clicks: 40, leads: 6, won: 2 }, "c1").label).toBe("Generando ventas");
  });

  it("conversion rate per 100 clicks, null without clicks", () => {
    expect(conversionRate(0, 3)).toBeNull();
    expect(conversionRate(40, 6)).toBe(15);
  });

  it("goal suggestions name the first product", () => {
    expect(goalSuggestions(["hamburguesas", "papas"])[0]).toBe("Vender más hamburguesas esta semana");
    expect(goalSuggestions([])).toHaveLength(5);
  });
});

describe("opportunities", () => {
  it("keeps valid opportunities, normalizes types and caps at five", () => {
    const out = validateOpportunities({
      resumen: "Foco en desayunos",
      oportunidades: [
        { tipo: "promocion", titulo: "2x1 en desayunos", porQue: "Día del Padre en 10 días", objetivo: "Vender 40 desayunos", urgencia: "esta_semana" },
        { tipo: "otra", titulo: "Sin objetivo", porQue: "", objetivo: "" },
        ...Array.from({ length: 6 }, (_, i) => ({ tipo: "vender", titulo: `T${i}`, porQue: "x", objetivo: `O${i}`, urgencia: "x" })),
      ],
    });
    expect(out.oportunidades).toHaveLength(5);
    expect(out.oportunidades[0]).toMatchObject({ tipo: "promocion", urgencia: "esta_semana" });
    expect(out.oportunidades[1].urgencia).toBe("este_mes");
  });

  it("fails when Claude returns nothing usable", () => {
    expect(() => validateOpportunities({ oportunidades: [] })).toThrow();
  });

  it("tells Claude when there is no history instead of inventing it", () => {
    const prompt = buildOpportunitiesPrompt({
      business: {
        name: "Café",
        industry: "Cafetería",
        description: "Café de especialidad",
        targetAudience: "Oficinistas",
        location: "Quito, Ecuador",
        avgTicket: null,
        objective: "sales",
        products: [{ name: "Desayunos" }],
        contentLanguage: "es",
        mainPlatforms: ["instagram"],
      },
      seasonal: [],
      competitorIdeas: [],
      learnings: [],
      dataInsights: [],
      today: "lunes",
    });
    expect(prompt).toContain("todavía no hay resultados registrados");
    expect(prompt).toContain("No inventes cifras");
  });
});
