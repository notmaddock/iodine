import { agents } from "../agents";
import { AgentSelector } from "./agent-selector";
import type { AgentSelection } from "./agent-selector";
import { ChatAttachmentCard } from "#/features/chat/chat-attachment";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { attachmentPreview } from "#/features/chat/chat-attachments";
import type { ChatAttachment } from "#/features/chat/chat-attachments";
import { ModelSelector } from "#/features/chat/composer/model-selector";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "#/components/ui/input-group";
import type { ChatModel } from "#/features/chat/chat-models";
import { cn } from "#/lib/utils";
import { ArrowUp, Paperclip, Plus, Square } from "lucide-react";
import { useRef, useState } from "react";
import { useChatAttachments } from "#/features/chat/composer/use-chat-attachments";
import type { HistoryAttachment } from "#/features/chat/composer/use-chat-attachments";

export function ChatComposer({
  agent,
  onAgentChange,
  draft,
  setDraft,
  isEmpty,
  autoFocus,
  isLoading,
  disabled,
  historyAttachments,
  model,
  effortIndex,
  onModelChange,
  onEffortChange,
  onSend,
  stop,
}: AgentSelection & {
  draft: string;
  setDraft: (draft: string) => void;
  isEmpty: boolean;
  autoFocus: boolean;
  isLoading: boolean;
  disabled: boolean;
  historyAttachments: HistoryAttachment[];
  model: ChatModel;
  effortIndex: number;
  onModelChange: (model: ChatModel) => void;
  onEffortChange: (index: number) => void;
  onSend: (prompt: string, attachments: ChatAttachment[]) => void;
  stop: () => void;
}) {
  const selected = agents.find(({ id }) => id === agent);
  const sourcesOnly = selected?.requireSource ?? false;
  const effort = model.efforts[effortIndex];
  const prompt = draft.trim();
  const fileInput = useRef<HTMLInputElement>(null);
  const fileDragDepth = useRef(0);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const {
    attachments,
    reading,
    acceptsDocuments,
    addFiles,
    canUseModel,
    isReading,
    clearAttachments,
    removeAttachment,
  } = useChatAttachments(
    model,
    historyAttachments,
    sourcesOnly || disabled || isLoading,
  );
  const canSend =
    !(sourcesOnly && attachments.length) &&
    Boolean(prompt || attachments.length) &&
    !reading &&
    !disabled;
  const canAttach = !sourcesOnly && !disabled && !isLoading && !reading;

  return (
    <form
      className={cn(
        "mx-auto grid w-full max-w-2xl gap-2 px-4 transition-[padding] duration-300 ease-out motion-reduce:transition-none",
        !isEmpty && "pb-4 sm:pb-6",
      )}
      onSubmit={(event) => {
        event.preventDefault();
        if (isLoading || !canSend || isReading()) return;
        onSend(prompt, attachments);
        clearAttachments();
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
      <InputGroup
        className="rounded-3xl border-border bg-card shadow-sm"
        onDragEnter={(event) => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          fileDragDepth.current++;
          setIsDraggingFiles(true);
        }}
        onDragOver={(event) => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = canAttach ? "copy" : "none";
        }}
        onDragLeave={(event) => {
          if (!event.dataTransfer.types.includes("Files")) return;
          fileDragDepth.current = Math.max(0, fileDragDepth.current - 1);
          if (!fileDragDepth.current) setIsDraggingFiles(false);
        }}
        onDrop={(event) => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          fileDragDepth.current = 0;
          setIsDraggingFiles(false);
          void addFiles(Array.from(event.dataTransfer.files));
        }}
      >
        {isDraggingFiles && canAttach && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center gap-2 rounded-[inherit] border-2 border-dashed border-ring bg-card/95 text-sm font-medium">
            <Paperclip aria-hidden="true" className="size-4" />
            Drop files to attach
          </div>
        )}
        {sourcesOnly && attachments.length > 0 && (
          <div className="px-4 pt-3 text-xs font-medium text-muted-foreground">
            Remove attachments to use this agent
          </div>
        )}
        {attachments.length > 0 && (
          <div className="flex max-h-32 w-full flex-wrap gap-2 overflow-y-auto px-3 pt-3">
            {attachments.map((attachment, index) => (
              <ChatAttachmentCard
                key={index}
                name={attachment.metadata.name}
                image={attachmentPreview(attachment.type, attachment.source)}
                onRemove={() => removeAttachment(index)}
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
        <InputGroupAddon
          align="block-end"
          className="@container gap-1.5 px-3 max-[360px]:gap-1"
        >
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <InputGroupButton
                  size="icon-sm"
                  className="rounded-full bg-muted text-foreground"
                  aria-label="Add attachments"
                  disabled={!canAttach}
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
          <AgentSelector
            agent={agent}
            onAgentChange={onAgentChange}
            isEmpty={isEmpty}
          />
          <ModelSelector
            compact={!!agent}
            model={model}
            effortIndex={effortIndex}
            onModelChange={(next) => {
              if (!canUseModel(next)) return;
              onModelChange(next);
              const matchingIndex = next.efforts.indexOf(effort as never);
              onEffortChange(matchingIndex >= 0 ? matchingIndex : 0);
            }}
            onEffortChange={onEffortChange}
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
