import "server-only";
import { callProvider, resolveModel } from "@/lib/ai";
import type { AiCredentials, GeneratedContentPiece, PieceScene } from "@/lib/contentAi";

// The business's text AI (Claude or GPT) rewrites a scene's visual
// description the way video/image models read best — one subject, a
// concrete action, a motivated camera, light and lens. Used by "Mejorar con
// Claude" on one scene and by "Generar todas las escenas" (where it also
// gets the whole script, so every clip shares one look and setting).

type Business = {
  name: string;
  industry: string;
  location: string;
  brandTone: string | null;
  brandColors: string | null;
};

export async function improveVisualPrompt(input: {
  ai: AiCredentials;
  business: Business;
  scene: PieceScene;
  current: string;
  stillOnly: boolean;
  piece?: GeneratedContentPiece; // whole script → keep continuity across scenes
}): Promise<string> {
  const { ai, business, scene, current, stillOnly, piece } = input;
  const continuity = piece
    ? `
This is scene ${scene.numero} of ${piece.escenas.length} of one reel (hook: "${piece.hook}"). All scenes must look like the same video: same place, same light, same color grade, same subject when it repeats. The whole script, for reference:
${piece.escenas.map((s) => `${s.numero}. ${s.queMostrar}`).join("\n")}
Describe ONLY scene ${scene.numero}.`
    : "";
  const instruction = `You write prompts for AI ${stillOnly ? "image" : "video"} models for short vertical social videos of a local business.
Rewrite the scene description below into one prompt in English, max 110 words, as plain text (no lists, no quotes, no preamble).
Rules: one clear subject; ${stillOnly ? "a single photographable moment that a slow camera push-in can bring alive (no action that needs motion)" : `one concrete physical action with a beginning and an end that fits in about ${scene.duracionSegundos} seconds`}; a motivated camera (angle, lens, movement); light and color; texture details that make it look real and local to ${business.location}.
Keep: vertical 9:16 framing, no on-screen text, letters, logos or watermarks, no recognizable real people or brands. Do not include dialogue.
${continuity}
Business: ${business.name}, ${business.industry}. Brand tone: ${business.brandTone ?? "not specified"}. Brand colors: ${business.brandColors ?? "not specified"}.
Script scene — what we see: ${scene.queMostrar}. How it was meant to be filmed: ${scene.comoGrabar}.
Current description:
${current || "(empty)"}`;

  const text = (await callProvider(ai.provider, ai.apiKey, resolveModel(ai.provider, ai.model), instruction, 600)).trim();
  if (text.length < 20) throw new Error("La IA no devolvió una descripción. Intenta de nuevo.");
  return text.replace(/^["“]|["”]$/g, "").slice(0, 4000);
}
