CREATE TABLE "web_search_settings" (
  "user_id" text PRIMARY KEY NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "enabled" integer NOT NULL CHECK ("enabled" IN (0, 1)),
  "provider" text NOT NULL CHECK ("provider" IN ('langsearch', 'tavily')),
  "langsearch_key" text,
  "tavily_key" text,
  CHECK (
    "enabled" = 0
    OR ("provider" = 'langsearch' AND "langsearch_key" IS NOT NULL)
    OR ("provider" = 'tavily' AND "tavily_key" IS NOT NULL)
  )
);
