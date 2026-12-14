-- Billing per business (2026-12-14): $99/month per business, paid with
-- PayPhone or bank transfer. Accounts no longer wait for manual activation:
-- clients sign up, create their business and pay to use it. The admin can
-- still disable a whole account (User.enabled = false).
ALTER TABLE "Business" ADD COLUMN "paidUntil" TIMESTAMP(3);
ALTER TABLE "Business" ADD COLUMN "billingOverride" TEXT;
ALTER TABLE "Business" ADD COLUMN "reminderStage" INTEGER NOT NULL DEFAULT 0;

-- Clients that were already enabled keep 30 days to move to paid billing.
UPDATE "Business" b SET "paidUntil" = NOW() + INTERVAL '30 days'
FROM "user" u
WHERE u.id = b."userId" AND u.role = 'client' AND u.enabled = true AND b."isDemo" = false;

-- Pending clients can now enter (and pay per business).
UPDATE "user" SET enabled = true WHERE role = 'client' AND enabled = false;

CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "userId" TEXT,
    "userEmail" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "amountCents" INTEGER NOT NULL,
    "months" INTEGER NOT NULL DEFAULT 1,
    "reference" TEXT,
    "receiptPath" TEXT,
    "clientTransactionId" TEXT,
    "providerTransactionId" TEXT,
    "periodStart" TIMESTAMP(3),
    "periodEnd" TIMESTAMP(3),
    "note" TEXT,
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Payment_clientTransactionId_key" ON "Payment"("clientTransactionId");
CREATE INDEX "Payment_status_createdAt_idx" ON "Payment"("status", "createdAt");
CREATE INDEX "Payment_businessId_createdAt_idx" ON "Payment"("businessId", "createdAt");
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "AppSetting" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AppSetting_pkey" PRIMARY KEY ("key")
);
ALTER TABLE "user" ALTER COLUMN "enabled" SET DEFAULT true;
