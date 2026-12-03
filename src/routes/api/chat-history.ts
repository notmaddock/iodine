import { getAuthSession } from "#/lib/auth.server";
import type { ChatSummary } from "#/lib/chat-history";
import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { z } from "zod";

const uuid = z.uuid();
const saveChat = z.object({
  id: uuid,
  userId: z.string(),
  revision: uuid,
  previousRevision: uuid.nullable(),
  messages: z
    .array(
      z.object({
        id: z.string(),
        role: z.enum(["user", "assistant"]),
        parts: z.array(
          z.object({ type: z.enum(["text", "thinking"]), content: z.string() }),
        ),
      }),
    )
    .min(1),
});

export const Route = createFileRoute("/api/chat-history")({
  server: {
    handlers: {
      GET: ({ request }) => getHistory(request),
      POST: ({ request }) => saveHistory(request),
    },
  },
});

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

async function getHistory(request: Request) {
  const session = await getAuthSession(request);
  if (!session) return json(null, 401);

  const id = new URL(request.url).searchParams.get("id");
  if (id === null) {
    const { results } = await env.IODINE_DB.prepare(
      "SELECT id, title, updated_at AS updatedAt FROM chat WHERE user_id = ? ORDER BY updated_at DESC",
    )
      .bind(session.user.id)
      .all<ChatSummary>();
    return json(results);
  }

  if (!uuid.safeParse(id).success) return json(null, 400);
  const row = await env.IODINE_DB.prepare(
    "SELECT id, messages, revision FROM chat WHERE user_id = ? AND id = ?",
  )
    .bind(session.user.id, id)
    .first<{ id: string; messages: string; revision: string }>();
  return row
    ? json({ ...row, messages: JSON.parse(row.messages) })
    : json(null, 404);
}

async function saveHistory(request: Request) {
  const session = await getAuthSession(request);
  if (!session) return json(null, 401);
  if (
    request.headers.get("content-type")?.split(";")[0] !== "application/json"
  ) {
    return json(null, 415);
  }

  const parsed = saveChat.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json(null, 400);
  const { id, userId, revision, previousRevision, messages } = parsed.data;
  if (userId !== session.user.id) return json(null, 403);

  const prompt = messages
    .find(({ role }) => role === "user")
    ?.parts.filter(({ type }) => type === "text")
    .map(({ content }) => content)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  if (!prompt) return json(null, 400);

  const transcript = JSON.stringify(messages);
  if (new TextEncoder().encode(transcript).byteLength > 1_900_000) {
    return json(null, 413);
  }

  const title = Array.from(prompt).slice(0, 80).join("");
  const updatedAt = Date.now();
  const saved = await env.IODINE_DB.prepare(
    `INSERT INTO chat (user_id, id, title, messages, revision, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (user_id, id) DO UPDATE SET
       messages = excluded.messages,
       revision = excluded.revision,
       updated_at = CASE WHEN chat.revision = excluded.revision
                         THEN chat.updated_at ELSE excluded.updated_at END
     WHERE chat.revision IN (?, excluded.revision)
     RETURNING id, title, updated_at AS updatedAt`,
  )
    .bind(userId, id, title, transcript, revision, updatedAt, previousRevision)
    .first<ChatSummary>();

  return saved ? json(saved) : json(null, 409);
}
