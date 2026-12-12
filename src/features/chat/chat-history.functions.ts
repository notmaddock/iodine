import { getAuthSession } from "#/features/auth/auth.server";
import type { ChatSummary, SavedChat } from "#/features/chat/chat-history";
import {
  chatId,
  chatOwner,
  manageChatInput,
  openingPromptTitle,
  pinChatInput,
  renameChatInput,
  saveChatInput,
  savedChatContent,
  savedTranscript,
} from "#/features/chat/chat-history";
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
      "SELECT id, title, updated_at AS updatedAt, pinned_at AS pinnedAt FROM chat WHERE user_id = ? ORDER BY updated_at DESC, id",
    )
      .bind(userId)
      .all<ChatSummary>();
    return results;
  });

export const getChat = createServerFn({ method: "GET" })
  .validator(chatId)
  .handler(async ({ data: id }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const session = await getAuthSession(getRequest());
    if (!session) return { status: "unauthorized" } as const;

    const row = await env.IODINE_DB.prepare(
      "SELECT id, messages, revision FROM chat WHERE user_id = ? AND id = ?",
    )
      .bind(session.user.id, id)
      .first<{ id: string; messages: string; revision: string }>();
    if (!row) return { status: "missing" } as const;

    const content: unknown = JSON.parse(row.messages);
    const chat: SavedChat = {
      id: row.id,
      revision: row.revision,
      ...(Array.isArray(content)
        ? { messages: savedTranscript.parse(content) }
        : savedChatContent.parse(content)),
    };
    return { status: "found", chat } as const;
  });

export const saveChat = createServerFn({ method: "POST" })
  .validator(saveChatInput)
  .handler(
    async ({
      data: {
        id,
        userId,
        revision,
        previousRevision,
        agent,
        messages,
        versions,
        title,
      },
    }) => {
      if (!(await isCurrentUser(userId)))
        return { status: "unauthorized" } as const;

      const openingMessage = messages.find(({ role }) => role === "user");
      const prompt = openingMessage?.parts
        .flatMap((part) => (part.type === "text" ? [part.content] : []))
        .join(" ");
      const attachmentName = openingMessage?.metadata?.attachments[0]?.name;
      const fallbackTitle =
        openingPromptTitle(prompt ?? "") ||
        (attachmentName
          ? openingPromptTitle(attachmentName) || "Attachment"
          : "");
      if (!fallbackTitle) return { status: "invalid" } as const;

      const serialized = JSON.stringify(
        agent || versions ? { agent, messages, versions } : messages,
      );
      if (new TextEncoder().encode(serialized).byteLength > 1_900_000) {
        return { status: "too-large" } as const;
      }

      const saved = await env.IODINE_DB.prepare(
        `INSERT INTO chat (user_id, id, title, messages, revision, updated_at)
       SELECT ?, ?, ?, ?, ?, ?
       WHERE ? IS NULL OR EXISTS (SELECT 1 FROM chat WHERE user_id = ? AND id = ?)
       ON CONFLICT (user_id, id) DO UPDATE SET
         messages = excluded.messages,
         revision = excluded.revision,
         updated_at = CASE WHEN chat.revision = excluded.revision
                           THEN chat.updated_at ELSE excluded.updated_at END
       WHERE (chat.revision = ? AND chat.revision <> excluded.revision
              AND json_extract(chat.messages, '$.agent') IS json_extract(excluded.messages, '$.agent'))
          OR (chat.revision = excluded.revision AND chat.messages = excluded.messages)
       RETURNING id, title, updated_at AS updatedAt, pinned_at AS pinnedAt`,
      )
        .bind(
          userId,
          id,
          title ?? fallbackTitle,
          serialized,
          revision,
          Date.now(),
          previousRevision,
          userId,
          id,
          previousRevision,
        )
        .first<ChatSummary>()
        .catch((error: unknown) => {
          console.error("Couldn’t save chat.", error);
          return undefined;
        });

      if (saved === undefined) return { status: "storage-error" } as const;
      if (!saved) return { status: "conflict" } as const;

      return { status: "saved", chat: saved } as const;
    },
  );

export const renameChat = createServerFn({ method: "POST" })
  .validator(renameChatInput)
  .handler(async ({ data: { id, userId, title } }) => {
    if (!(await isCurrentUser(userId))) return null;

    return env.IODINE_DB.prepare(
      "UPDATE chat SET title = ? WHERE user_id = ? AND id = ? RETURNING id, title, updated_at AS updatedAt, pinned_at AS pinnedAt",
    )
      .bind(title, userId, id)
      .first<ChatSummary>();
  });

export const deleteChat = createServerFn({ method: "POST" })
  .validator(manageChatInput)
  .handler(async ({ data: { id, userId } }) => {
    if (!(await isCurrentUser(userId))) return false;

    await env.IODINE_DB.prepare("DELETE FROM chat WHERE user_id = ? AND id = ?")
      .bind(userId, id)
      .run();
    return true;
  });

export const deleteAllChats = createServerFn({ method: "POST" })
  .validator(chatOwner)
  .handler(async ({ data: { userId } }) => {
    if (!(await isCurrentUser(userId))) return false;

    await env.IODINE_DB.prepare("DELETE FROM chat WHERE user_id = ?")
      .bind(userId)
      .run();
    return true;
  });

export const setChatPinned = createServerFn({ method: "POST" })
  .validator(pinChatInput)
  .handler(async ({ data: { id, userId, pinned } }) => {
    if (!(await isCurrentUser(userId))) return null;

    return env.IODINE_DB.prepare(
      `UPDATE chat
       SET pinned_at = CASE WHEN ? THEN COALESCE(pinned_at, ?) ELSE NULL END
       WHERE user_id = ? AND id = ?
       RETURNING id, title, updated_at AS updatedAt, pinned_at AS pinnedAt`,
    )
      .bind(pinned ? 1 : 0, Date.now(), userId, id)
      .first<ChatSummary>();
  });
