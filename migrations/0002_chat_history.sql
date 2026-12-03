CREATE TABLE "chat" (
  "user_id" text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "id" text NOT NULL,
  "title" text NOT NULL,
  "messages" text NOT NULL,
  "revision" text NOT NULL,
  "updated_at" integer NOT NULL,
  PRIMARY KEY ("user_id", "id")
);

CREATE INDEX "chat_user_updated_at" ON "chat" ("user_id", "updated_at" DESC);
