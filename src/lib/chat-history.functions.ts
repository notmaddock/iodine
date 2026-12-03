import { getAuthSession } from "#/lib/auth.server";
import type { ChatSummary, SavedChat } from "#/lib/chat-history";
import {
  chatId,
  chatOwner,
  saveChatInput,
  transcript,
} from "#/lib/chat-history";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { env } from "cloudflare:workers";

async function isCurrentUser(userId: string) {
  setResponseHeader("Cache-Control", "private, no-store");
  const session = await getAuthSession(getRequest());
  return session?.user.id === userId;
}

export const listChats = createServerFn({ method: "GET" })
  .validator(chatOwner)
  .handler(async ({ data: { userId } }) => {
    if (!(await isCurrentUser(userId))) return null;

    const { results } = await env.IODINE_DB.prepare(
      "SELECT id, title, updated_at AS updatedAt FROM chat WHERE user_id = ? ORDER BY updated_at DESC, id",
    )
      .bind(userId)
      .all<ChatSummary>();
    return results;
  });

export const getChat = createServerFn({ method: "GET" })
  .validator(chatOwner.extend({ id: chatId }))
  .handler(async ({ data: { id, userId } }): Promise<SavedChat | null> => {
    if (!(await isCurrentUser(userId))) return null;

    const row = await env.IODINE_DB.prepare(
      "SELECT id, messages, revision FROM chat WHERE user_id = ? AND id = ?",
    )
      .bind(userId, id)
      .first<{ id: string; messages: string; revision: string }>();
    return row
      ? { ...row, messages: transcript.parse(JSON.parse(row.messages)) }
      : null;
  });

export const saveChat = createServerFn({ method: "POST" })
  .validator(saveChatInput)
  .handler(
    async ({ data: { id, userId, revision, previousRevision, messages } }) => {
      if (!(await isCurrentUser(userId)))
        return { status: "unauthorized" } as const;

      const prompt = messages
        .find(({ role }) => role === "user")
        ?.parts.filter(({ type }) => type === "text")
        .map(({ content }) => content)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      if (!prompt) return { status: "invalid" } as const;

      const serialized = JSON.stringify(messages);
      if (new TextEncoder().encode(serialized).byteLength > 1_900_000) {
        return { status: "too-large" } as const;
      }

      const title = Array.from(prompt).slice(0, 80).join("");
      const saved = await env.IODINE_DB.prepare(
        `INSERT INTO chat (user_id, id, title, messages, revision, updated_at)
       SELECT ?, ?, ?, ?, ?, ?
       WHERE ? IS NULL OR EXISTS (SELECT 1 FROM chat WHERE user_id = ? AND id = ?)
       ON CONFLICT (user_id, id) DO UPDATE SET
         messages = excluded.messages,
         revision = excluded.revision,
         updated_at = CASE WHEN chat.revision = excluded.revision
                           THEN chat.updated_at ELSE excluded.updated_at END
       WHERE (chat.revision = ? AND chat.revision <> excluded.revision)
          OR (chat.revision = excluded.revision AND chat.messages = excluded.messages)
       RETURNING id, title, updated_at AS updatedAt`,
      )
        .bind(
          userId,
          id,
          title,
          serialized,
          revision,
          Date.now(),
          previousRevision,
          userId,
          id,
          previousRevision,
        )
        .first<ChatSummary>();

      return saved
        ? ({ status: "saved", chat: saved } as const)
        : ({ status: "conflict" } as const);
    },
  );
