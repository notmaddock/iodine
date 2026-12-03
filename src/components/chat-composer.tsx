import { ModelSelector } from "#/components/model-selector";
import { Alert, AlertDescription } from "#/components/ui/alert";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "#/components/ui/input-group";
import { chatModels } from "#/lib/chat-models";
import type { ChatModel } from "#/lib/chat-models";
import { cn } from "#/lib/utils";
import { ArrowUp, Square } from "lucide-react";
import { useState } from "react";

export function ChatComposer({
  draft,
  setDraft,
  isEmpty,
  isLoading,
  disabled,
  generationFailed,
  saveError,
  retrySave,
  onSend,
  stop,
}: {
  draft: string;
  setDraft: (draft: string) => void;
  isEmpty: boolean;
  isLoading: boolean;
  disabled: boolean;
  generationFailed: boolean;
  saveError: string;
  retrySave: () => void;
  onSend: (
    prompt: string,
    model: ChatModel["id"],
    effort: ChatModel["efforts"][number],
  ) => void;
  stop: () => void;
}) {
  const [model, setModel] = useState<ChatModel>(chatModels[0]);
  const [effortIndex, setEffortIndex] = useState(0);
  const effort = model.efforts[effortIndex];
  const prompt = draft.trim();

  return (
    <form
      className={cn(
        "mx-auto grid w-full max-w-2xl gap-2 px-4 transition-[padding] duration-300 ease-out motion-reduce:transition-none",
        !isEmpty && "pb-4 sm:pb-6",
      )}
      onSubmit={(event) => {
        event.preventDefault();
        if (disabled || isLoading || !prompt) return;
        onSend(prompt, model.id, effort);
      }}
    >
      {generationFailed && (
        <Alert variant="destructive">
          <AlertDescription>
            Couldn’t generate a reply. Try again.
          </AlertDescription>
        </Alert>
      )}
      {saveError && (
        <Alert variant="destructive">
          <AlertDescription className="flex flex-wrap items-center gap-2">
            {saveError}
            <InputGroupButton
              type="button"
              variant="outline"
              onClick={retrySave}
            >
              Retry save
            </InputGroupButton>
          </AlertDescription>
        </Alert>
      )}
      <InputGroup className="rounded-3xl border-border bg-card shadow-sm">
        <InputGroupTextarea
          aria-label="Prompt"
          placeholder="Ask anything"
          autoFocus
          rows={1}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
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
        <InputGroupAddon align="block-end" className="justify-end gap-1.5 px-3">
          <ModelSelector
            model={model}
            effortIndex={effortIndex}
            onModelChange={(next) => {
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
              disabled={!prompt || disabled}
            >
              <ArrowUp />
            </InputGroupButton>
          )}
        </InputGroupAddon>
      </InputGroup>
    </form>
  );
}
