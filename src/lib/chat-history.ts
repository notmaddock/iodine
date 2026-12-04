import { z } from "zod";

export interface ChatSummary {
  id: string;
  title: string;
  updatedAt: number;
  pinnedAt: number | null;
}

export const chatTitleEvent = "iodine.chat-title";
export const chatTitle = z
  .string()
  .trim()
  .refine(
    (title) =>
      title.length > 0 &&
      Array.from(title).length <= 80 &&
      !/[\p{Cc}\p{Zl}\p{Zp}]/u.test(title),
  );

export const generatedChatTitle = chatTitle;

export function openingPromptTitle(prompt: string) {
  return Array.from(prompt.replace(/\s+/g, " ").trim()).slice(0, 80).join("");
}

export const chatId = z.uuid();
export const chatOwner = z.object({ userId: z.string().min(1) });
export const manageChatInput = chatOwner.extend({ id: chatId });
export const renameChatInput = manageChatInput.extend({ title: chatTitle });
export const pinChatInput = manageChatInput.extend({ pinned: z.boolean() });
export const transcript = z
  .array(
    z.object({
      id: z.string().min(1),
      role: z.enum(["user", "assistant"]),
      parts: z.array(
        z.object({ type: z.enum(["text", "thinking"]), content: z.string() }),
      ),
    }),
  )
  .min(1);

export const saveChatInput = chatOwner.extend({
  id: chatId,
  revision: chatId,
  previousRevision: chatId.nullable(),
  title: generatedChatTitle.optional(),
  messages: transcript,
});

export interface SavedChat {
  id: string;
  messages: z.output<typeof transcript>;
  revision: string;
}
