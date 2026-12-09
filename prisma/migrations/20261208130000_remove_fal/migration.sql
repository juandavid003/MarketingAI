-- fal.ai removed as an AI video provider (2026-12-08): video is Claude +
-- Higgsfield. Businesses that preferred fal go back to "automatic".
UPDATE "Business" SET "videoAiProvider" = NULL WHERE "videoAiProvider" = 'fal';
ALTER TABLE "Business" DROP COLUMN "falApiKeyEncrypted";
