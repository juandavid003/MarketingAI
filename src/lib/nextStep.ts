import type { FunnelStep } from "@/lib/campaignFunnel";

// The one thing to do now, shown first on the business home, so nobody has to
// guess where to go. Pure: unit-tested.

export type NextStep = {
  stage: 0 | 1 | 2 | 3 | 4; // step of the flow it belongs to; 0 = setup
  title: string;
  text: string;
  cta: string;
  href: string; // relative to /business/[id]; "#..." stays on the home
};

export function nextStep(s: {
  isOwner: boolean;
  newLeads: number; // written down but not contacted yet
  profilePercent: number;
  outOfCredits: boolean;
  campaigns: number;
  connected: boolean;
  latest: { title: string; step: FunnelStep } | null; // the newest campaign
  scheduled: number;
}): NextStep {
  if (s.newLeads > 0) {
    return {
      stage: 4,
      title: s.newLeads === 1 ? "Responde a 1 persona interesada" : `Responde a ${s.newLeads} personas interesadas`,
      text: "Te escribieron y todavía no las has contactado.",
      cta: "Ver consultas",
      href: "leads?status=new",
    };
  }
  if (s.profilePercent < 50) {
    return { stage: 0, title: "Cuéntale a la IA de tu negocio", text: "Qué vendes, a quién y cómo hablas. Con eso escribe como tú.", cta: "Completar perfil", href: "profile" };
  }
  if (s.outOfCredits && s.isOwner) {
    return { stage: 0, title: "Recarga créditos para seguir creando", text: "Los usas en campañas, guiones y videos.", cta: "Recargar", href: "billing#creditos" };
  }
  if (s.campaigns === 0) {
    return { stage: 2, title: "Crea tu primera campaña", text: "Elige qué quieres conseguir y la IA arma el resto.", cta: "Elegir objetivo", href: "#objetivo" };
  }
  if (!s.connected && s.isOwner) {
    return { stage: 3, title: "Conecta Facebook e Instagram", text: "Así tus publicaciones salen solas, a su hora.", cta: "Conectar", href: "connections" };
  }
  if (s.latest && s.latest.step.stage < 4) {
    return { stage: s.latest.step.stage, title: s.latest.step.next.replace(/\.$/, ""), text: `Campaña “${s.latest.title}”.`, cta: "Continuar", href: s.latest.step.href };
  }
  if (s.scheduled === 0) {
    return { stage: 3, title: "Programa tus próximas publicaciones", text: "Tu calendario está vacío desde hoy.", cta: "Abrir calendario", href: "calendar" };
  }
  return { stage: 4, title: "Mira qué está funcionando", text: "Repite lo que trajo consultas y ventas.", cta: "Ver resultados", href: "results" };
}
