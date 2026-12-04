import {
  attachmentBudget,
  imageLimit,
  imageMimeTypes,
  pdfMimeType,
  supportsAttachment,
} from "#/features/chat/chat-attachments";
import type { ChatAttachment } from "#/features/chat/chat-attachments";
import type { ChatModel } from "#/features/chat/chat-models";
import { useRef, useState } from "react";
import { toast } from "sonner";

export type HistoryAttachment = {
  type: ChatAttachment["type"];
  source: { value: string };
};

function readFileContents(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function useChatAttachments(
  model: ChatModel,
  history: HistoryAttachment[],
  disabled: boolean,
) {
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [reading, setReading] = useState(false);
  const readingFiles = useRef(false);
  const combined = [...history, ...attachments];
  const acceptsDocuments = supportsAttachment(model, "document");

  async function addFiles(files: File[]) {
    if (!files.length || disabled || readingFiles.current) return;
    readingFiles.current = true;
    setReading(true);
    const added: ChatAttachment[] = [];
    let size = combined.reduce(
      (total, part) => total + part.source.value.length,
      0,
    );
    let images = combined.filter(({ type }) => type === "image").length;

    try {
      for (const file of files) {
        const imageMimeType = imageMimeTypes.find(
          (mimeType) => mimeType === file.type,
        );
        const type = imageMimeType
          ? "image"
          : file.type === pdfMimeType
            ? "document"
            : undefined;
        if (!type || !supportsAttachment(model, type)) {
          toast(`${model.label} can’t attach ${file.name}.`, {
            description: acceptsDocuments
              ? "Use PNG, JPEG, WebP, or PDF."
              : "Use PNG, JPEG, or WebP.",
          });
          continue;
        }
        if (!file.size) {
          toast(`${file.name} is empty.`);
          continue;
        }
        const encodedSize = Math.ceil(file.size / 3) * 4;
        if (size + encodedSize > attachmentBudget) {
          toast(`${file.name} exceeds the attachment limit.`, {
            description:
              "The active conversation can send up to 8 MB of files per request.",
          });
          continue;
        }
        if (type === "image" && images >= imageLimit) {
          toast("This chat can hold up to 8 images.");
          continue;
        }
        try {
          const value = await readFileContents(file);
          const metadata = {
            name:
              file.name.slice(0, 255) ||
              (imageMimeType ? "Image" : "Document.pdf"),
          };
          added.push(
            imageMimeType
              ? {
                  type: "image",
                  source: { type: "data", mimeType: imageMimeType, value },
                  metadata,
                }
              : {
                  type: "document",
                  source: { type: "data", mimeType: pdfMimeType, value },
                  metadata,
                },
          );
          size += encodedSize;
          if (imageMimeType) images++;
        } catch {
          toast(`Couldn’t read ${file.name}.`);
        }
      }
      setAttachments((current) => [...current, ...added]);
    } finally {
      readingFiles.current = false;
      setReading(false);
    }
  }

  function canUseModel(next: ChatModel) {
    if (readingFiles.current) return false;
    if (combined.some(({ type }) => !supportsAttachment(next, type))) {
      toast(`${next.label} doesn’t support the files in this chat.`);
      return false;
    }
    return true;
  }

  return {
    attachments,
    reading,
    acceptsDocuments,
    addFiles,
    canUseModel,
    isReading: () => readingFiles.current,
    clearAttachments: () => setAttachments([]),
    removeAttachment: (index: number) =>
      setAttachments((current) => current.filter((_, item) => item !== index)),
  };
}
