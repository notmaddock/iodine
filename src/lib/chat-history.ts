import { z } from "zod";

export interface ChatSummary {
  id: string;
  title: string;
  updatedAt: number;
}

export const chatId = z.uuid();
export const chatOwner = z.object({ userId: z.string().min(1) });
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
  messages: transcript,
});

export interface SavedChat {
  id: string;
  messages: z.output<typeof transcript>;
  revision: string;
}
