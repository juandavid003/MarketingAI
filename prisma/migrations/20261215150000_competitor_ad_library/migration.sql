-- The competitor's advertiser id in Meta's public Ad Library
-- (view_all_page_id), so its link opens only that advertiser's ads.
ALTER TABLE "Competitor" ADD COLUMN "adLibraryPageId" TEXT;
