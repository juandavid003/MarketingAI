# Video con IA

> 2026-12-23: la IA la paga la plataforma y al cliente se le descuentan **créditos** (plan y recargas: [PLAN_Y_CREDITOS.md](PLAN_Y_CREDITOS.md)). Donde abajo dice "key del cliente", hoy es la de la plataforma, guardada en `/admin`.

> 2026-11-22, actualizado 2026-12-08: el video con IA es **solo Claude + Higgsfield**. Claude escribe la descripción de cada escena; Higgsfield genera el clip.

## Qué hace

En cada escena de un guion (*Contenido → Guiones → guion*), además de **Subir toma**, el dueño o encargado puede **“Generar con IA”**:

1. **La IA de video es Higgsfield** (único proveedor desde 2026-12-08). El selector y la recomendación (`src/lib/videoGen/recommend.ts`) se mantienen para cuando se agregue otro.
2. **Revisar qué se ve y qué dice la voz** (dos cajas editables, armadas del guion).
3. Opcional: **“Mejorar con Claude”** reescribe la descripción como la leen mejor los modelos de imagen y video: un sujeto, una acción, cámara, luz. No genera nada, solo propone el texto.
4. **Generar.** El clip **entra como una toma más**: se le quitan silencios, se subtitula con el texto del guion, se revisa y se arma con las demás escenas (subtítulos, hook, logo, 9:16 / 4:5 / 1:1). La toma muestra “Generada con IA”. Creativos, calendario y publicaciones no distinguen si una escena se grabó o se generó.

### Todo el video de una vez (Claude + Higgsfield) — 2026-12-08

Arriba de las escenas, **“Generar el video completo con IA”**: con Higgsfield y, si el negocio tiene su key de Claude, **Claude escribe la descripción de cada escena viendo el guion completo**, para que todas compartan lugar, luz y estilo (`improveVisualPrompt` en `src/lib/videoGen/improve.ts`, el mismo de “Mejorar con Claude”). Luego cada escena se genera en paralelo con la voz del guion y sigue el flujo normal; cuando todas están listas se arma el video. Solo toca escenas sin toma (o con error); “reemplazar” regenera también las listas. Si Claude falla en una escena, esa sale con la descripción del guion. Acción: `generateAllScenesWithAi` en `content-actions.ts`.

Decisiones:
- **La IA rellena escenas, no reemplaza el flujo.** Grabar sigue siendo lo principal (más barato y más auténtico).
- **Sin texto en el clip.** Textos y logo los pone el armado en el color de marca.
- **Narrador fuera de cámara, sin personas reales reconocibles.** Evita “testimonios” falsos.
- **Keys del cliente** (decisión 2026-11-16). Sin cifras de costo inventadas: se informa que lo cobra el proveedor.
- **Prompt determinista** (`sceneVideoPrompt` en `src/lib/videoGen/prompt.ts`): lo que se ve en las cajas es exactamente lo que se envía.

## Proveedor (estado al 2026-12-08)

| Proveedor | Key que usa | Modelo por defecto | Bueno para |
|---|---|---|---|
| **Higgsfield** (`higgsfield`) | key propia (ID + secreto de su consola, guardada como `ID:SECRETO`) | `bytedance/seedance-2.0/text-to-video` (720p, con sonido) | Movimiento real cinematográfico con voz y sonido en el mismo clip, 4–15 s; también Kling 3.0 y Happy Horse con la misma key. |

**Combinación recomendada** (Configuración la muestra marcando lo que el negocio ya tiene):

| Trabajo | Recomendada |
|---|---|
| Estrategia, campañas, guiones y textos por red | Claude |
| Revisión de tomas y edición de videos subidos (sobre fotogramas) | Claude |
| Escenas de video con IA | Higgsfield |
| Imágenes de campaña | Higgsfield Soul |

Desde 2026-12-09 no hay OpenAI ni Gemini: los subtítulos salen del texto conocido (frase del guion, narración de la IA o lo que el dueño escribe al subir un video) repartido sobre los tramos con voz que detecta el silencio; Claude no oye audio.

Más una guía corta por red (Reels, TikTok, Shorts, Facebook) en `PLATFORM_TIPS`.

Quitados (decisión del fundador, 2026-12-08: "solo Higgsfield y Claude"):
- **fal.ai**: migración `20261208130000_remove_fal` borra la columna de la key. Kling y Seedance siguen disponibles a través de Higgsfield.
- **Gemini Omni** (video) y **OpenAI imagen + movimiento + voz TTS**: archivos `providers/gemini.ts`, `providers/openaiStill.ts`, `stillMotion.ts`, `openaiSpeech.ts` borrados (están en git si se quieren de vuelta). Migración `20261208140000_video_only_higgsfield` devuelve a "automática" a quien los tenía como preferidos. Las keys de Gemini y OpenAI se quedan: siguen haciendo la revisión visual y los subtítulos.

Descartados antes: **OpenAI Sora 2** (API apagada 2026-09-24), **Veo 3.1 preview** (retirado 2026-10-22).

Este mercado cambia cada pocos meses: por eso la app nunca llama a un modelo directamente.

Higgsfield (docs: https://docs.higgsfield.ai/docs/api-reference/overview): `POST https://api.higgsfield.ai/<modelo>` con `Authorization: Key ID:SECRETO` y cuerpo JSON plano → `status_url` → estados `queued | in_progress | completed | failed | nsfw | canceled`, video en `video.url` (se guarda 7 días; lo descargamos). Saldo insuficiente es **403**, no 402. `failed`/`nsfw` no se cobran. Los campos cambian por familia (`higgsfieldBody`): Seedance `resolution` + `generate_audio`; Kling 3.0 `sound: "on"`; Happy Horse sin audio. Los parámetros de Kling 3.0 vienen de un resumen de la doc: verificarlos con la primera key real.

**Precio.** Para Seedance y Kling, `POST /estimate/<modelo>` no devuelve un número sino la tarifa en texto ("720p: $0.1735 … × segundos" o "sound=on: $0.1443"); `priceFromDescription` la lee y multiplica por la duración. Hasta 2026-12-13 esas escenas se registraban en US$0.

## Modelos y recomendación (2026-12-13)

Catálogo único en `src/lib/aiCatalog.ts` (precios de lista de Higgsfield del 2026-12-13, consultados con su API de precios):

| Modelo | US$/s | Para qué |
|---|---|---|
| Kling 3.0 Standard (720p, sonido) | 0,107 | Producto, plato, local |
| Kling 3.0 Pro (1080p, sonido) | 0,144 | Personas y manos sin diálogo |
| Seedance 2.0 (720p, voz) | 0,174 | Escenas con voz |
| Happy Horse 1.1 (1080p, sin sonido) | 0,18 | Planos con música |
| Seedance 2.5 (720p) | 0,265 | Solo la escena estrella |

**Automático por escena** (por defecto, `videoAiModels.higgsfield = "auto"`): `recommendVideoModel` elige Seedance solo donde hay voz, Kling Pro para acción sin voz y Kling Standard para producto o lugar. Cada toma guarda el modelo con que se pidió (`SceneTake.aiModel = "higgsfield:<modelo>"`) y `generateSceneTake` usa ese, no el de Ajustes.

Claude también tiene modo automático (`CLAUDE_ROUTE` en `src/lib/aiUsage.ts`): Opus 5.5 para oportunidades, campañas, guiones, distribución y aprendizajes; Sonnet 5.5 para textos por red, ideas, prompts, revisión de tomas, edición y asistente.

## Cómo cambiarlo

De menos a más esfuerzo:

1. **Un negocio quiere otro modelo** → *Negocio → IA y consumo → Elige los modelos*. Sin deploy.
2. **Mover a todos los negocios que no eligieron modelo** → variable `VIDEO_AI_DEFAULT_MODEL_<PROVEEDOR>` (ver `deploy/env.example`) y reiniciar. Sin cambio de código.
3. **Cambiar el modelo recomendado o sus precios** → `VIDEO_MODELS` y `recommendVideoModel` en `src/lib/aiCatalog.ts` (con pruebas en `tests/aiCatalog.test.ts`).
4. **Cambiar qué se recomienda** → puntajes y motivos en `src/lib/videoGen/recommend.ts` (con sus pruebas).
5. **Agregar un proveedor** → un archivo `src/lib/videoGen/providers/<id>.ts` que implemente `VideoGenProvider` (`types.ts`: `generate`, `clampDuration`, `keySource`, `strengths`, `realMotion`), una línea en `VIDEO_PROVIDERS` (`index.ts`), su puntaje en `recommend.ts` y, si usa una key nueva, su campo en `Business` y en `credentials.ts`. Pruebas en `tests/videoGen.test.ts` con `fetch` simulado.

Si un proveedor cambia el formato de respuesta, el lugar a tocar es su archivo en `providers/`.

## Piezas

| Archivo | Rol |
|---|---|
| `src/lib/videoGen/types.ts` | Contrato `VideoGenProvider`, `VideoGenError` (mensajes que ve el usuario). |
| `src/lib/videoGen/index.ts` | Registro, modelos por proveedor, `resolveVideoModel` (negocio → env → default). |
| `src/lib/videoGen/prompt.ts` | `sceneVideoPrompt` (qué se ve + voz), `promptWithNarration` para modelos con sonido propio. |
| `src/lib/videoGen/recommend.ts` | Recomendación por escena y red, combinación recomendada, guía por red. |
| `src/lib/videoGen/credentials.ts` | Qué key usa cada proveedor y cuáles tiene el negocio. |
| `src/lib/videoGen/providers/*.ts` | Un archivo por proveedor. |
| `src/lib/videoGen/improve.ts` | Claude reescribe la descripción de una escena (sola o viendo el guion completo). |
| `src/lib/jobs/generateTake.ts` | Job en segundo plano: genera → límites de uso → guarda → `processSceneTake`. |
| `content-actions.ts → generateTakeWithAi`, `generateAllScenesWithAi`, `improveScenePrompt` | Generar con la IA elegida; “Mejorar con Claude/GPT”. `retryTake` regenera si el clip nunca llegó. |
| `src/lib/aiCatalog.ts` | Modelos de Claude y Higgsfield que se ofrecen, precios, recomendación y costo estimado por acción. |
| `settings/KeyConnect.tsx`, `settings/ModelPicker.tsx`, `settings/video-ai-actions.ts` | Configuración (solo dueño): una key por IA con verificación, modelos con recomendación, auditoría. |

Datos: `Business.videoAiProvider` (preferida; vacío = automática), `higgsfieldApiKeyEncrypted`, `videoAiModels` (JSON por proveedor); `SceneTake.source ("upload" | "ai")`, `aiPrompt`, `aiNarration`, `aiModel` (`"proveedor:modelo"`); estado de toma `generating`. Migraciones `20261123120000_video_ai`, `20261124120000_video_ai_providers`, `20261208120000_higgsfield`, `20261208130000_remove_fal`, `20261208140000_video_only_higgsfield`. Los minutos generados cuentan en el límite mensual como cualquier toma.

## Skills de Claude Code instaladas para esto

Vendorizadas en `.claude/skills/` (la CLI `npx skills add` exige Node 22; el equipo usa Node 20, por eso se versionan en git):

| Skill | Fuente | Para qué sirve aquí |
|---|---|---|
| `fal-shot-craft` | fal-ai-community/skills (MIT) | Escribir/mejorar el prompt de un plano: acción física, cámara, continuidad. Base de “Mejorar con Claude”. |
| `fal-prompting` | fal-ai-community/skills | Cómo escribir prompts por familia de modelo (Kling, GPT Image…). |
| `model-routing` | fal-ai-community/skills | Elegir modelo por rol cuando toque cambiar el default. |
| `fal-video-generation` | fal-ai-community/skills | Generar/transformar clips (imagen→video, extender, reestilizar). |
| `ugc` | fal-ai-community/skills | Videos verticales cortos tipo creador/UGC: el formato de este producto. |
| `genmedia` | fal-ai-community/skills | CLI para probar modelos, esquemas y precios antes de cambiar un default. |
| `remotion-best-practices` (+ captions, render, saas…) | remotion-dev/remotion `packages/skills` | Si el armado pasa de ffmpeg a plantillas React. Remotion requiere licencia de empresa por encima de cierto tamaño (`remotion-license`). |

Para actualizarlas: clonar los repos y copiar las carpetas otra vez (o, con Node 22, `npx skills add fal-ai-community/skills` / `npx skills add remotion-dev/skills`).

## Pendiente

- Probar Higgsfield con la key real del fundador (Seedance 2.0 por defecto); confirmar campos de Kling 3.0 y si conviene 1080p.
- Imagen → video real (animar la foto del producto con Higgsfield: `image_url` + subida firmada): falta el campo de imagen en el contrato y la UI.
- Si Remotion entra al armado, evaluar la licencia antes.
