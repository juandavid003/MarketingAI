-- AI video: Higgsfield as a provider, with its own client-owned key
-- ("KEY_ID:KEY_SECRET", encrypted).
ALTER TABLE "Business" ADD COLUMN "higgsfieldApiKeyEncrypted" TEXT;
