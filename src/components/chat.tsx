import { AuthButton, SignInGate } from "#/components/auth-controls";
import { Alert, AlertDescription } from "#/components/ui/alert";
import { Bubble, BubbleContent } from "#/components/ui/bubble";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "#/components/ui/input-group";
import { Message, MessageContent } from "#/components/ui/message";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "#/components/ui/message-scroller";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "#/components/ui/select";
import { Slider } from "#/components/ui/slider";
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceLine,
  TraceTitle,
} from "#/components/ui/trace";
import { chatModels, effortLabels } from "#/lib/chat-models";
import type { ChatModel } from "#/lib/chat-models";
import type { AuthControls } from "#/lib/use-auth";
import { cn } from "#/lib/utils";
import { fetchServerSentEvents, useChat } from "@tanstack/ai-react";
import { ArrowUp, Square } from "lucide-react";
import { useState } from "react";
import { Streamdown } from "streamdown";

const connection = fetchServerSentEvents("/api/chat");

export function Chat({
  auth,
  draft,
  setDraft,
}: {
  auth: AuthControls;
  draft: string;
  setDraft: (draft: string) => void;
}) {
  const [threadId] = useState(() => crypto.randomUUID());
  const { messages, sendMessage, stop, isLoading, error } = useChat({
    connection,
    threadId,
    queue: "drop",
  });
  const [model, setModel] = useState<ChatModel>(chatModels[0]);
  const [effortIndex, setEffortIndex] = useState(0);
  const [showSignIn, setShowSignIn] = useState(false);
  const effort = model.efforts[effortIndex];
  const prompt = draft.trim();
  const isEmpty = messages.length === 0;

  if (showSignIn && !auth.isSignedIn) {
    return (
      <main className="min-h-0 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-6">
          <Message align="end">
            <MessageContent>
              <Bubble align="end" variant="secondary">
                <BubbleContent className="whitespace-pre-wrap">
                  {prompt}
                </BubbleContent>
              </Bubble>
            </MessageContent>
          </Message>
          <SignInGate>
            <AuthButton auth={auth} />
          </SignInGate>
        </div>
      </main>
    );
  }

  return (
    <main
      className={cn(
        "grid min-h-0 transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none",
        isEmpty
          ? "grid-rows-[minmax(0,1fr)_auto_1fr]"
          : "grid-rows-[minmax(0,1fr)_auto_0fr]",
      )}
    >
      {isEmpty ? (
        <div className="flex min-h-0 items-end justify-center px-4 pb-6">
          <h1 className="text-center text-3xl font-semibold tracking-tight">
            What can I help with?
          </h1>
        </div>
      ) : (
        <MessageScrollerProvider autoScroll>
          <MessageScroller>
            <MessageScrollerViewport aria-label="Conversation">
              <MessageScrollerContent className="mx-auto w-full max-w-2xl gap-5 px-4 py-6">
                {messages.map((message) => {
                  const user = message.role === "user";
                  const streaming = isLoading && message === messages.at(-1);
                  const thinking =
                    streaming &&
                    !message.parts.some((part) => part.type === "text");
                  return (
                    <MessageScrollerItem
                      key={message.id}
                      messageId={message.id}
                      scrollAnchor={user}
                    >
                      <Message align={user ? "end" : "start"}>
                        <MessageContent className="gap-3">
                          {message.parts.map((part, index) => {
                            if (part.type === "thinking" && part.content) {
                              return (
                                <Reasoning
                                  key={index}
                                  text={part.content}
                                  running={thinking}
                                />
                              );
                            }
                            if (part.type !== "text") return null;
                            return user ? (
                              <Bubble
                                key={index}
                                align="end"
                                variant="secondary"
                              >
                                <BubbleContent className="whitespace-pre-wrap">
                                  {part.content}
                                </BubbleContent>
                              </Bubble>
                            ) : (
                              <Streamdown
                                key={index}
                                isAnimating={streaming}
                                className="min-w-0 break-words"
                              >
                                {part.content}
                              </Streamdown>
                            );
                          })}
                        </MessageContent>
                      </Message>
                    </MessageScrollerItem>
                  );
                })}
                {isLoading && messages.at(-1)?.role === "user" && (
                  <Trace>
                    <TraceLine status="running">
                      <TraceTitle>Waiting for reply</TraceTitle>
                    </TraceLine>
                  </Trace>
                )}
              </MessageScrollerContent>
            </MessageScrollerViewport>
            <MessageScrollerButton />
          </MessageScroller>
        </MessageScrollerProvider>
      )}

      <form
        className={cn(
          "mx-auto grid w-full max-w-2xl gap-2 px-4 transition-[padding] duration-300 ease-out motion-reduce:transition-none",
          !isEmpty && "pb-4 sm:pb-6",
        )}
        onSubmit={(event) => {
          event.preventDefault();
          if (!prompt || isLoading || auth.isPending) return;
          if (!auth.isSignedIn) {
            setShowSignIn(true);
            return;
          }
          void sendMessage(prompt, { body: { model: model.id, effort } });
          setDraft("");
        }}
      >
        {error && (
          <Alert variant="destructive">
            <AlertDescription>
              Couldn’t generate a reply. Try again.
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
          <InputGroupAddon align="block-end" className="flex-wrap px-3">
            <Select
              value={model.id}
              onValueChange={(id) => {
                const next = chatModels.find((item) => item.id === id);
                if (next) {
                  setModel(next);
                  setEffortIndex(0);
                }
              }}
            >
              <SelectTrigger size="sm" aria-label="Model">
                <SelectValue>{model.label}</SelectValue>
              </SelectTrigger>
              <SelectContent
                side="top"
                align="start"
                alignItemWithTrigger={false}
              >
                {chatModels.map(({ id, label }) => (
                  <SelectItem key={id} value={id}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="grid w-24 gap-1 text-xs text-muted-foreground">
              <span>Effort: {effortLabels[effort]}</span>
              <Slider
                value={[effortIndex]}
                min={0}
                max={model.efforts.length - 1}
                onValueChange={(value) =>
                  setEffortIndex(typeof value === "number" ? value : value[0])
                }
                thumbProps={{
                  "aria-label": "Reasoning effort",
                  getAriaValueText: (_formatted, value) =>
                    effortLabels[model.efforts[value]],
                }}
              />
            </div>
            {isLoading ? (
              <InputGroupButton
                key="stop"
                type="button"
                variant="default"
                size="icon-sm"
                className="ml-auto rounded-full"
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
                className="ml-auto rounded-full"
                aria-label="Send message"
                disabled={!prompt || auth.isPending}
              >
                <ArrowUp />
              </InputGroupButton>
            )}
          </InputGroupAddon>
        </InputGroup>
      </form>

      <div aria-hidden="true" className="min-h-0 overflow-hidden" />
    </main>
  );
}

function Reasoning({ text, running }: { text: string; running: boolean }) {
  const [open, setOpen] = useState<boolean>();

  return (
    <Trace>
      <TraceCollapsible open={open ?? running} onOpenChange={setOpen}>
        <TraceCollapsibleTrigger>
          <TraceLine status={running ? "running" : undefined}>
            <TraceTitle>{running ? "Thinking" : "Thought process"}</TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent className="whitespace-pre-wrap break-words">
          {text}
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  );
}
