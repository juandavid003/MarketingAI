-- The platform runs only on Claude + Higgsfield (2026-12-09), each on the
-- client's own key. OpenAI text keys can't call Claude: clear them so the
-- owner is asked for a Claude key. Whisper, GPT Image and Gemini keys go.
UPDATE "Business"
SET "aiApiKeyEncrypted" = NULL, "aiModel" = NULL, "aiConfiguredAt" = NULL
WHERE "aiProvider" IS DISTINCT FROM 'anthropic';

ALTER TABLE "Business" DROP COLUMN "aiProvider";
ALTER TABLE "Business" DROP COLUMN "openaiTranscriptionKeyEncrypted";
ALTER TABLE "Business" DROP COLUMN "openaiImageKeyEncrypted";
ALTER TABLE "Business" DROP COLUMN "geminiApiKeyEncrypted";
ALTER TABLE "Business" ADD COLUMN "claudeMonthlyCapUsd" DOUBLE PRECISION;
ALTER TABLE "Business" ADD COLUMN "higgsfieldMonthlyCapUsd" DOUBLE PRECISION;

ALTER TABLE "VideoAsset" ADD COLUMN "spokenText" TEXT;

CREATE TABLE "AiUsageEvent" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "feature" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "cacheReadTokens" INTEGER NOT NULL DEFAULT 0,
    "cacheWriteTokens" INTEGER NOT NULL DEFAULT 0,
    "units" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "costUsd" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiUsageEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AiUsageEvent_businessId_createdAt_idx" ON "AiUsageEvent"("businessId", "createdAt");

ALTER TABLE "AiUsageEvent" ADD CONSTRAINT "AiUsageEvent_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "OpportunityScan" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OpportunityScan_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "OpportunityScan_businessId_createdAt_idx" ON "OpportunityScan"("businessId", "createdAt");

ALTER TABLE "OpportunityScan" ADD CONSTRAINT "OpportunityScan_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
