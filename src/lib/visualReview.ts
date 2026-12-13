import { askClaude, type ClaudeAi } from "@/lib/claude";
import { resolveClaudeModel } from "@/lib/aiUsage";
import { extractFrames } from "@/lib/frames";
import type { PieceScene } from "@/lib/contentAi";

// Visual review of a scene take by Claude: it looks at a few frames of the
// take (lib/frames.ts) and says whether the framing, light, focus and
// content match what the scene asked for. Claude doesn't hear audio: voice
// problems are caught by the rules in lib/takeReview.ts (no voice, too
// short, too long). Cost is recorded per call (Negocio → IA y consumo).

const REVIEW_FRAMES = 6;

export type VisualIssue = { tipo: string; detalle: string };

export type VisualReview = {
  verdict: "ok" | "rerecord";
  issues: VisualIssue[];
  tip: string;
  model: string;
  costUsd?: number; // reviews made with Gemini before 2026-12-09
};

function buildPrompt(scene: PieceScene, language: string): string {
  return `Eres un director de fotografía que revisa la toma de UNA escena de un video corto para redes sociales, grabada con celular por el dueño de un negocio (no es profesional).

Lo que pedía el guion para esta escena:
- Qué debe verse: ${scene.queMostrar || "(sin indicación)"}
- Cómo grabarla: ${scene.comoGrabar || "(sin indicación)"}
- Qué se dice: ${scene.queDecir ? `"${scene.queDecir}"` : "(sin diálogo)"}
- Texto que irá en pantalla arriba: ${scene.textoPantalla ? `"${scene.textoPantalla}"` : "(ninguno)"}

Te doy fotogramas de la toma (cada uno con su segundo). Decide si conviene volver a grabarla. Revisa solo lo que ves:
- encuadre (sujeto cortado, demasiado lejos, mucho espacio vacío, zona superior tapada por el texto),
- luz (muy oscura, contraluz, quemada),
- enfoque o nitidez,
- movimiento (temblor fuerte, giros bruscos),
- contenido (no se ve lo que pide el guion),
- orientación (horizontal cuando el video final es vertical: es aceptable si lo importante queda en el centro).
Sé práctico: pide regrabar solo si el problema se notará en el video final. Detalles menores no son motivo.
Escribe los textos en ${language}.

Responde ÚNICAMENTE con JSON: {"veredicto": "ok" | "regrabar", "problemas": [{"tipo": "encuadre|luz|enfoque|movimiento|contenido|orientacion", "detalle": "qué pasa y en qué segundo, si aplica"}], "consejo": "qué hacer en la próxima toma, o cadena vacía"}`;
}

export async function reviewTakeVisually(input: {
  ai: ClaudeAi;
  inputPath: string;
  durationSeconds: number;
  scene: PieceScene;
  language: string;
}): Promise<VisualReview> {
  const frames = await extractFrames(input.inputPath, input.durationSeconds, REVIEW_FRAMES);
  if (frames.length === 0) throw new Error("No se pudieron leer fotogramas de la toma.");
  const text = await askClaude(input.ai, {
    feature: "take_review",
    prompt: buildPrompt(input.scene, input.language),
    images: frames,
    maxTokens: 800,
    effort: "low",
  });
  return { ...parseVisualVerdict(text), model: resolveClaudeModel(input.ai.model, "take_review") };
}

export function parseVisualVerdict(text: string): Pick<VisualReview, "verdict" | "issues" | "tip"> {
  let v: Record<string, unknown> = {};
  try {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    v = JSON.parse(start >= 0 ? text.slice(start, end + 1) : text);
  } catch {
    throw new Error("Claude devolvió una respuesta que no se pudo leer.");
  }
  const issues = (Array.isArray(v.problemas) ? v.problemas : [])
    .map((p) => (typeof p === "object" && p !== null ? (p as Record<string, unknown>) : {}))
    .map((p) => ({ tipo: String(p.tipo ?? "").trim() || "otro", detalle: String(p.detalle ?? "").trim() }))
    .filter((p) => p.detalle)
    .slice(0, 6);
  return {
    verdict: v.veredicto === "regrabar" ? "rerecord" : "ok",
    issues,
    tip: typeof v.consejo === "string" ? v.consejo.trim() : "",
  };
}

export const VISUAL_ISSUE_LABEL: Record<string, string> = {
  encuadre: "Encuadre",
  luz: "Luz",
  enfoque: "Enfoque",
  movimiento: "Movimiento",
  contenido: "Contenido",
  audio: "Audio",
  orientacion: "Orientación",
};
