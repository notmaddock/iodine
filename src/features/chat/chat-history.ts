import { agents } from "./agents";
import { mcpCallDetails, skippedToolCall } from "../settings/mcp/contracts";
import { directPageToolName, directPageTrace } from "./direct-page";
import {
  attachmentLabel,
  documentAttachment,
  imageAttachment,
} from "#/features/chat/chat-attachments";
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
const savedToolCall = z.object({
  type: z.literal("tool-call"),
  id: z.string().min(1),
  arguments: z.string().max(4096).catch(""),
  state: z.enum([
    "awaiting-input",
    "input-streaming",
    "input-complete",
    "approval-requested",
    "approval-responded",
    "complete",
    "error",
  ]),
});

export const transcript = z
  .array(
    z.object({
      id: z.string().min(1),
      role: z.enum(["user", "assistant"]),
      metadata: z
        .object({
          attachments: z.array(attachmentLabel).optional(),
          thoughtDurations: z.array(z.number().nonnegative()).optional(),
          workDurationMs: z.number().nonnegative().optional(),
        })
        .optional(),
      parts: z.array(
        z.union([
          z.object({ type: z.literal("text"), content: z.string() }),
          z.object({ type: z.literal("thinking"), content: z.string() }),
          z.union([
            savedToolCall.extend({
              arguments: z
                .string()
                .transform((value) =>
                  value.length > 50000 ? value.slice(0, 50000) + "…" : value,
                ),
              resultMetadata: z
                .union([mcpCallDetails, skippedToolCall])
                .optional()
                .catch(undefined),
              name: z.string().regex(/^mcp_[a-z0-9]{1,24}_\d+_[A-Za-z0-9_-]*$/),
            }),
            savedToolCall.extend({
              name: z.literal("web_search"),
            }),
            savedToolCall.extend({
              name: z.literal(directPageToolName),
              output: directPageTrace.optional().catch(undefined),
            }),
          ]),
          z.object({ type: z.literal("tool-result") }),
          imageAttachment,
          documentAttachment,
        ]),
      ),
    }),
  )
  .min(1);

export const savedTranscript = transcript.transform((messages) =>
  messages.map(({ id, role, metadata, parts }) => {
    const attachments = [
      ...(metadata?.attachments ?? []),
      ...parts.flatMap((part) =>
        part.type === "image" || part.type === "document"
          ? [{ type: part.type, name: part.metadata.name }]
          : [],
      ),
    ];
    return {
      id,
      role,
      parts: parts.filter(
        (part) =>
          part.type === "text" ||
          part.type === "thinking" ||
          part.type === "tool-call",
      ),
      ...(attachments.length || metadata?.workDurationMs !== undefined
        ? {
            metadata: { ...metadata, attachments },
          }
        : {}),
    };
  }),
);

export const savedTurnVersions = z
  .object({
    index: z.number().int().nonnegative(),
    alternatives: z.array(savedTranscript),
  })
  .refine(({ index, alternatives }) => index <= alternatives.length);

export const agentId = z.literal(agents.map(({ id }) => id));
export const savedChatContent = z.object({
  agent: agentId.optional(),
  messages: savedTranscript,
  versions: savedTurnVersions.optional(),
});

export const saveChatInput = chatOwner.extend({
  id: chatId,
  revision: chatId,
  previousRevision: chatId.nullable(),
  title: generatedChatTitle.optional(),
  ...savedChatContent.shape,
});

export interface SavedChat extends z.output<typeof savedChatContent> {
  id: string;
  revision: string;
}
