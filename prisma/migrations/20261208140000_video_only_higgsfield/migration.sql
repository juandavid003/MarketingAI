-- AI video is Claude + Higgsfield only (2026-12-08): the Gemini Omni and
-- OpenAI still-image video providers were removed. Businesses that
-- preferred one go back to "automatic". The Gemini and OpenAI keys stay:
-- they still do the visual review and the subtitles.
UPDATE "Business" SET "videoAiProvider" = NULL WHERE "videoAiProvider" IN ('gemini', 'openai');
