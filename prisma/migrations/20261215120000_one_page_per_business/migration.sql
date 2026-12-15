-- One Facebook page (and its Instagram) per business (2026-12-15). Until now
-- every page the Meta account administers was stored for each business, so a
-- business could publish on another business's page.
--
-- Connections with several pages keep only the one named like the business
-- (ignoring case, spaces and punctuation). If none or more than one matches,
-- none is kept and the owner picks it in Conexiones: nothing is published
-- until then.
WITH ranked AS (
  SELECT p."id",
         COUNT(*) OVER (PARTITION BY p."connectionId") AS total,
         regexp_replace(lower(p."name"), '[^[:alnum:]]', '', 'g') = regexp_replace(lower(b."name"), '[^[:alnum:]]', '', 'g') AS matches,
         COUNT(*) FILTER (
           WHERE regexp_replace(lower(p."name"), '[^[:alnum:]]', '', 'g') = regexp_replace(lower(b."name"), '[^[:alnum:]]', '', 'g')
         ) OVER (PARTITION BY p."connectionId") AS match_count
  FROM "SocialPage" p
  JOIN "SocialConnection" s ON s."id" = p."connectionId"
  JOIN "Business" b ON b."id" = s."businessId"
)
DELETE FROM "SocialPage"
WHERE "id" IN (SELECT "id" FROM ranked WHERE total > 1 AND NOT (matches AND match_count = 1));

DROP INDEX "SocialPage_connectionId_facebookPageId_key";
CREATE UNIQUE INDEX "SocialPage_connectionId_key" ON "SocialPage"("connectionId");
