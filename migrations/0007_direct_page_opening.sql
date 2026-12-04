ALTER TABLE "web_search_settings"
ADD COLUMN "allow_direct_opening" integer NOT NULL DEFAULT 0
CHECK ("allow_direct_opening" IN (0, 1));
