CREATE TABLE "generative_ui_settings" (
  "user_id" text PRIMARY KEY NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "enabled" integer NOT NULL CHECK ("enabled" IN (0, 1))
);
