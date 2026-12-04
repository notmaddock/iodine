import { ChatAttachmentCard } from "#/components/chat-attachment";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import {
  attachmentBudget,
  attachmentDataUrl,
  imageLimit,
  imageMimeTypes,
  pdfMimeType,
  supportsAttachment,
} from "#/lib/chat-attachments";
import type { ChatAttachment } from "#/lib/chat-attachments";
import { ModelSelector } from "#/components/model-selector";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "#/components/ui/input-group";
import { chatModels } from "#/lib/chat-models";
import type { ChatModel } from "#/lib/chat-models";
import { cn } from "#/lib/utils";
import { ArrowUp, Paperclip, Plus, Square } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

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

export function ChatComposer({
  draft,
  setDraft,
  isEmpty,
  autoFocus,
  isLoading,
  disabled,
  historyAttachments,
  onSend,
  stop,
}: {
  draft: string;
  setDraft: (draft: string) => void;
  isEmpty: boolean;
  autoFocus: boolean;
  isLoading: boolean;
  disabled: boolean;
  historyAttachments: {
    type: ChatAttachment["type"];
    source: { value: string };
  }[];
  onSend: (
    prompt: string,
    model: ChatModel["id"],
    effort: ChatModel["efforts"][number],
    attachments: ChatAttachment[],
  ) => void;
  stop: () => void;
}) {
  const [model, setModel] = useState<ChatModel>(chatModels[0]);
  const [effortIndex, setEffortIndex] = useState(0);
  const effort = model.efforts[effortIndex];
  const prompt = draft.trim();
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [reading, setReading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const readingFiles = useRef(false);
  const combined = [...historyAttachments, ...attachments];
  const canSend =
    Boolean(prompt || attachments.length) && !reading && !disabled;
  const acceptsDocuments = supportsAttachment(model, "document");

  async function addFiles(files: File[]) {
    if (!files.length || disabled || isLoading || readingFiles.current) return;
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

  return (
    <form
      className={cn(
        "mx-auto grid w-full max-w-2xl gap-2 px-4 transition-[padding] duration-300 ease-out motion-reduce:transition-none",
        !isEmpty && "pb-4 sm:pb-6",
      )}
      onSubmit={(event) => {
        event.preventDefault();
        if (isLoading || !canSend || readingFiles.current) return;
        onSend(prompt, model.id, effort, attachments);
        setAttachments([]);
      }}
    >
      <input
        ref={fileInput}
        type="file"
        multiple
        hidden
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          void addFiles(files);
        }}
      />
      <InputGroup className="rounded-3xl border-border bg-card shadow-sm">
        {attachments.length > 0 && (
          <div className="flex max-h-32 w-full flex-wrap gap-2 overflow-y-auto px-3 pt-3">
            {attachments.map((attachment, index) => (
              <ChatAttachmentCard
                key={index}
                name={attachment.metadata.name}
                image={
                  attachment.type === "image"
                    ? attachmentDataUrl(attachment)
                    : undefined
                }
                onRemove={() =>
                  setAttachments((current) =>
                    current.filter((_, item) => item !== index),
                  )
                }
              />
            ))}
          </div>
        )}
        <InputGroupTextarea
          aria-label="Prompt"
          placeholder="Ask anything"
          autoFocus={autoFocus}
          rows={1}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onPaste={(event) => {
            const files = Array.from(event.clipboardData.files);
            if (!files.length) return;
            if (!event.clipboardData.getData("text/plain"))
              event.preventDefault();
            void addFiles(files);
          }}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          className="max-h-40 min-h-0 px-4 py-3 text-base md:text-base"
        />
        <InputGroupAddon align="block-end" className="gap-1.5 px-3">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <InputGroupButton
                  size="icon-sm"
                  className="mr-auto rounded-full bg-muted text-foreground"
                  aria-label="Add attachments"
                  disabled={disabled || isLoading || reading}
                >
                  <Plus />
                </InputGroupButton>
              }
            />
            <DropdownMenuContent
              side={isEmpty ? "bottom" : "top"}
              sideOffset={12}
              className="w-max max-w-[calc(100vw-2rem)] p-1.5"
            >
              <DropdownMenuItem
                className="gap-3 px-3 py-2"
                onClick={() => fileInput.current?.click()}
              >
                <Paperclip aria-hidden="true" />
                <span className="flex flex-col gap-0.5">
                  <span className="font-medium">Add photos and files</span>
                  <span className="text-xs text-muted-foreground">
                    Upload {acceptsDocuments ? "images or PDFs" : "images"} from
                    your device
                  </span>
                </span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <ModelSelector
            model={model}
            effortIndex={effortIndex}
            onModelChange={(next) => {
              if (readingFiles.current) return;
              if (
                combined.some(({ type }) => !supportsAttachment(next, type))
              ) {
                toast(`${next.label} doesn’t support the files in this chat.`);
                return;
              }
              setModel(next);
              const matchingIndex = next.efforts.indexOf(effort as never);
              setEffortIndex(matchingIndex >= 0 ? matchingIndex : 0);
            }}
            onEffortChange={setEffortIndex}
          />
          {isLoading ? (
            <InputGroupButton
              key="stop"
              type="button"
              variant="default"
              size="icon-sm"
              className="rounded-full"
              aria-label="Stop generating"
              onClick={stop}
            >
              <Square />
            </InputGroupButton>
          ) : (
            <InputGroupButton
              key="send"
              type="submit"
              variant="default"
              size="icon-sm"
              className="rounded-full"
              aria-label="Send message"
              disabled={!canSend}
            >
              <ArrowUp />
            </InputGroupButton>
          )}
        </InputGroupAddon>
      </InputGroup>
    </form>
  );
}
