-- One plan with AI credits included (2026-12-23): the platform pays Claude
-- and Higgsfield. Additive only; businesses already paid keep their dates and
-- get credits from their next payment.
ALTER TABLE "Business" ADD COLUMN "planCreditsUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Business" ADD COLUMN "extraCreditsUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Business" ADD COLUMN "creditsPeriodEnd" TIMESTAMP(3);

ALTER TABLE "Payment" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'subscription';
ALTER TABLE "Payment" ADD COLUMN "creditsUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;

ALTER TABLE "AiUsageEvent" ADD COLUMN "fundedBy" TEXT NOT NULL DEFAULT 'own';
ALTER TABLE "AiUsageEvent" ADD COLUMN "extraUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "AiUsageEvent" ADD COLUMN "settled" BOOLEAN NOT NULL DEFAULT true;
CREATE INDEX "AiUsageEvent_settled_createdAt_idx" ON "AiUsageEvent"("settled", "createdAt");
