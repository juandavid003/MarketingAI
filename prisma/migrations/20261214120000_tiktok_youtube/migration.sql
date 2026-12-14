-- TikTok and YouTube connections per business (2026-12-14), and the
-- account a publish job uploads to.
CREATE TABLE "PlatformAccount" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "handle" TEXT,
    "avatarUrl" TEXT,
    "accessToken" TEXT NOT NULL,
    "refreshToken" TEXT,
    "tokenExpiresAt" TIMESTAMP(3),
    "scopes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlatformAccount_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PlatformAccount_businessId_provider_key" ON "PlatformAccount"("businessId", "provider");

ALTER TABLE "PlatformAccount" ADD CONSTRAINT "PlatformAccount_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "PublishJob" ADD COLUMN "platformAccountId" TEXT;
ALTER TABLE "PublishJob" ADD COLUMN "title" TEXT;
