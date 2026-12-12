import type { ChatModel } from "#/features/chat/chat-models";
import { z } from "zod";

export const imageMimeTypes = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;
export const pdfMimeType = "application/pdf";

export const attachmentBytes = 8_000_000;
export const attachmentBudget = Math.ceil(attachmentBytes / 3) * 4;
export const imageLimit = 8;

const inlineSource = z.object({
  type: z.literal("data"),
  value: z.base64().min(1).max(attachmentBudget),
});
const fileMetadata = z.object({ name: z.string().min(1).max(255) });

export const imageAttachment = z.object({
  type: z.literal("image"),
  source: inlineSource.extend({ mimeType: z.enum(imageMimeTypes) }),
  metadata: fileMetadata,
});
export const documentAttachment = z.object({
  type: z.literal("document"),
  source: inlineSource.extend({ mimeType: z.literal(pdfMimeType) }),
  metadata: fileMetadata,
});

export const attachmentLabel = fileMetadata.extend({
  type: z.enum(["image", "document"]),
});

export type ChatAttachment =
  z.output<typeof imageAttachment> | z.output<typeof documentAttachment>;

export function supportsAttachment(
  model: ChatModel,
  type: ChatAttachment["type"],
) {
  return model.input.some((input) => input === type);
}

export function attachmentPreview(
  type: ChatAttachment["type"],
  source: { mimeType?: string; value: string },
) {
  if (type !== "image") return undefined;
  return `data:${source.mimeType};base64,${source.value}`;
}
