import type { PieceScene } from "@/lib/contentAi";
import { recommendVideoModel, type VideoPick } from "@/lib/aiCatalog";

// Which AI to use, and why — shown next to every choice so the owner can
// pick another one knowingly. These are editorial rules from how each
// option works (real motion vs. a still with camera movement, native sound
// or not), not measured performance: nothing here claims a number.

export type SceneKind = "action" | "still" | "mixed";

// Spanish scripts: what the camera sees decides if a still can carry it.
const ACTION =
  /\b(persona|personas|gente|client[ea]s?|manos?|cocinand|preparand|sirviend|camin|corr|bail|habl|ríe|riendo|sonr|entrand|abriendo|mostrando cómo|aplicand|cortand|mezcland|vertiend|moviend|equipo|trabajand)/i;
const STILL =
  /\b(producto|plato|bebida|logo|fachada|local|vitrina|estante|empaque|botella|detalle|primer plano|close|foto|mesa servida|menú|letrero|vista|paisaje|interior)/i;

export function classifyScene(scene: Pick<PieceScene, "queMostrar" | "comoGrabar">): SceneKind {
  const text = `${scene.queMostrar} ${scene.comoGrabar}`;
  const action = ACTION.test(text);
  const still = STILL.test(text);
  if (action && !still) return "action";
  if (still && !action) return "still";
  return "mixed";
}

// Which Higgsfield model makes this scene in automatic mode, and why
// (lib/aiCatalog.ts): price follows what the scene needs, not the other way.
export function recommendSceneModel(
  scene: Pick<PieceScene, "queMostrar" | "comoGrabar" | "queDecir">,
  narration?: string
): VideoPick & { kind: SceneKind } {
  const kind = classifyScene(scene);
  const voice = (narration ?? scene.queDecir ?? "").trim().length > 0;
  return { kind, ...recommendVideoModel({ kind, hasVoice: voice }) };
}

export type Ranked = { id: string; score: number; reasons: string[]; available: boolean };

export type Recommendation = {
  kind: SceneKind;
  ranking: Ranked[]; // best first, available or not
  best: string | null; // best the business can use now
  bestOverall: string;
  upgradeHint: string | null; // when a provider they lack would do better
};

const BASE: Record<string, number> = { higgsfield: 3 };
const NAME: Record<string, string> = { higgsfield: "Higgsfield" };

export function recommendProvider(input: {
  scene: Pick<PieceScene, "queMostrar" | "comoGrabar">;
  platforms: string[]; // Business.mainPlatforms
  available: string[]; // provider ids the business has keys for
  providerIds: string[]; // registry order, for ties
}): Recommendation {
  const kind = classifyScene(input.scene);
  const shortVertical = input.platforms.some((p) => ["instagram", "tiktok", "youtube"].includes(p)) || input.platforms.length === 0;

  const ranking: Ranked[] = input.providerIds.map((id) => {
    const score = BASE[id] ?? 1;
    const reasons: string[] = [];
    if (id === "higgsfield") {
      if (kind === "action") reasons.push("Seedance y Kling dan movimiento cinematográfico de personas y manos.");
      else if (kind === "still") reasons.push("Movimiento real; para un producto quieto, un movimiento de cámara lento lo luce.");
      else reasons.push("Movimiento real para lo que pasa en la escena.");
      if (shortVertical) reasons.push("Genera la voz y el sonido en el mismo clip, que en Reels, TikTok y Shorts se nota.");
    } else {
      reasons.push("Genera la escena con movimiento real.");
    }
    return { id, score, reasons, available: input.available.includes(id) };
  });

  const order = (id: string) => input.providerIds.indexOf(id);
  ranking.sort((a, b) => b.score - a.score || order(a.id) - order(b.id));
  const best = ranking.find((r) => r.available)?.id ?? null;
  const bestOverall = ranking[0].id;
  const upgradeHint =
    best !== bestOverall && ranking[0].score - (ranking.find((r) => r.id === best)?.score ?? 0) >= 1
      ? `Para esta escena daría mejor resultado ${NAME[bestOverall] ?? bestOverall}: agrega su key en Mi negocio → Consumo de IA.`
      : null;
  return { kind, ranking, best, bestOverall, upgradeHint };
}

// What each of the two AIs does, shown in Settings with what the business
// already has. `needs` = which key makes it work.
export type StackKeys = { anthropic: boolean; higgsfield: boolean };

export const RECOMMENDED_STACK: {
  job: string;
  pick: string;
  why: string;
  needs: (keyof StackKeys)[]; // any of these
}[] = [
  {
    job: "Estrategia, campañas, guiones y textos por red",
    pick: "Claude",
    why: "Conoce tu negocio y tus resultados; sigue el tono de marca y escribe cada pieza para su red.",
    needs: ["anthropic"],
  },
  {
    job: "Revisión de tomas y edición de videos subidos",
    pick: "Claude",
    why: "Mira fotogramas del video: encuadre, luz, foco, si se ve lo que pide el guion; elige los mejores momentos.",
    needs: ["anthropic"],
  },
  {
    job: "Escenas de video con IA",
    pick: "Higgsfield (Seedance 2.0 o Kling 3.0, según la escena)",
    why: "Movimiento real con la voz y el sonido en el mismo clip; Claude escribe la descripción de cada escena y el sistema elige el modelo que la resuelve al mejor precio.",
    needs: ["higgsfield"],
  },
  {
    job: "Imágenes de campaña",
    pick: "Higgsfield (Soul)",
    why: "Fotos publicitarias realistas a partir del prompt que escribe Claude.",
    needs: ["higgsfield"],
  },
];

// Same output for every network; what changes is how it's cut and written.
export const PLATFORM_TIPS: { platform: string; format: string; tip: string }[] = [
  { platform: "Instagram Reels", format: "9:16", tip: "Hook en los primeros 2 s y subtítulos siempre: muchos lo ven sin sonido." },
  { platform: "TikTok", format: "9:16", tip: "El sonido pesa: voz o ambiente real antes que música genérica; escenas con movimiento." },
  { platform: "YouTube Shorts", format: "9:16", tip: "Menos de 60 s, título claro; la primera escena tiene que explicar de qué va." },
  { platform: "Facebook", format: "4:5 en el feed, 9:16 en Reels", tip: "Audiencia mayor: más texto en pantalla y una llamada a la acción directa." },
];

export function stackStatus(keys: StackKeys) {
  return RECOMMENDED_STACK.map((row) => ({ ...row, ready: row.needs.some((k) => keys[k]) }));
}
