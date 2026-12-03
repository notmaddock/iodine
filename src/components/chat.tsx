import { SignInButton, SignInGate } from "#/components/auth-controls";
import { MarkdownCode } from "#/components/code-block";
import { MessageActions } from "#/components/message-actions";
import { ModelSelector } from "#/components/model-selector";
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
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "#/components/ui/trace";
import { chatModels } from "#/lib/chat-models";
import type { ChatModel } from "#/lib/chat-models";
import { measureChatThroughput } from "#/lib/chat-throughput";
import type { ChatThroughput } from "#/lib/chat-throughput";
import type { AuthControls } from "#/lib/use-auth";
import { cn } from "#/lib/utils";
import { fetchServerSentEvents, useChat } from "@tanstack/ai-react";
import {
  ArrowUp,
  CircleCheckIcon,
  LoaderCircleIcon,
  Square,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Streamdown } from "streamdown";

const connection = fetchServerSentEvents("/api/chat");
const markdownComponents = { code: MarkdownCode };

export function Chat({
  auth,
  draft,
  setDraft,
  widthClassName,
}: {
  auth: AuthControls;
  draft: string;
  setDraft: (draft: string) => void;
  widthClassName: string;
}) {
  const [threadId] = useState(() => crypto.randomUUID());
  const measurement = useRef<ReturnType<typeof measureChatThroughput>>(null);
  const [throughputByMessage, setThroughputByMessage] = useState<
    Partial<Record<string, ChatThroughput>>
  >({});
  const { messages, sendMessage, stop, isLoading, error } = useChat({
    connection,
    threadId,
    queue: "drop",
    onChunk: (chunk) => measurement.current?.record(chunk, performance.now()),
    onFinish: (message) => {
      if (!measurement.current) return;
      const throughput = measurement.current.finish(performance.now());
      measurement.current = null;
      setThroughputByMessage((previous) => ({
        ...previous,
        [message.id]: throughput,
      }));
    },
  });
  const [model, setModel] = useState<ChatModel>(chatModels[0]);
  const [effortIndex, setEffortIndex] = useState(0);
  const [showSignIn, setShowSignIn] = useState(false);
  const [turnStartedAt, setTurnStartedAt] = useState<number>();
  const effort = model.efforts[effortIndex];
  const prompt = draft.trim();
  const isEmpty = messages.length === 0;

  if (showSignIn && !auth.isSignedIn) {
    return (
      <main className="min-h-0 overflow-y-auto">
        <div
          className={cn(
            "mx-auto flex w-full flex-col gap-6 px-4 py-6",
            widthClassName,
          )}
        >
          <Message align="end" className="text-base">
            <MessageContent>
              <Bubble align="end" variant="secondary">
                <BubbleContent className="px-4 py-2.5 text-base whitespace-pre-wrap">
                  {prompt}
                </BubbleContent>
              </Bubble>
            </MessageContent>
          </Message>
          <SignInGate>
            <SignInButton auth={auth} />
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
            <MessageScrollerViewport
              aria-label="Conversation"
              className="outline-none"
            >
              <MessageScrollerContent
                className={cn("mx-auto w-full gap-6 px-4 py-6", widthClassName)}
              >
                {messages.map((message) => {
                  const user = message.role === "user";
                  const isLast = message === messages.at(-1);
                  const streaming = isLoading && isLast;
                  const reply = user
                    ? ""
                    : message.parts
                        .flatMap((part) =>
                          part.type === "text" ? [part.content] : [],
                        )
                        .join("\n\n");
                  const throughput = throughputByMessage[message.id];
                  const hasVisiblePart = message.parts.some(
                    (part) =>
                      (part.type === "thinking" || part.type === "text") &&
                      Boolean(part.content),
                  );
                  const thinking =
                    streaming &&
                    !message.parts.some((part) => part.type === "text");
                  return (
                    <MessageScrollerItem
                      key={message.id}
                      messageId={message.id}
                      scrollAnchor={user}
                    >
                      <Message
                        align={user ? "end" : "start"}
                        className="text-base"
                      >
                        <MessageContent className="gap-3">
                          {!user && streaming && !hasVisiblePart && (
                            <ThinkingIndicator />
                          )}
                          {message.parts.map((part, index) => {
                            if (part.type === "thinking" && part.content) {
                              return (
                                <Reasoning
                                  key={index}
                                  text={part.content}
                                  running={thinking}
                                  startedAt={isLast ? turnStartedAt : undefined}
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
                                <BubbleContent className="px-4 py-2.5 text-base whitespace-pre-wrap">
                                  {part.content}
                                </BubbleContent>
                              </Bubble>
                            ) : (
                              <Streamdown
                                key={index}
                                isAnimating={streaming}
                                components={markdownComponents}
                                codeBlockMaxHeight={0}
                                tableMaxHeight={0}
                                lineNumbers={false}
                                className="min-w-0 leading-relaxed break-words"
                              >
                                {part.content}
                              </Streamdown>
                            );
                          })}
                          {!user && !streaming && (reply || throughput) && (
                            <MessageActions
                              text={reply}
                              throughput={throughput}
                            />
                          )}
                        </MessageContent>
                      </Message>
                    </MessageScrollerItem>
                  );
                })}
                {isLoading && messages.at(-1)?.role === "user" && (
                  <MessageScrollerItem messageId="pending-assistant">
                    <Message align="start" className="text-base">
                      <MessageContent>
                        <ThinkingIndicator />
                      </MessageContent>
                    </Message>
                  </MessageScrollerItem>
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
          setTurnStartedAt(Date.now());
          measurement.current = measureChatThroughput(performance.now());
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
          <InputGroupAddon
            align="block-end"
            className="justify-end gap-1.5 px-3"
          >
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

function ThinkingIndicator() {
  return (
    <Trace>
      <TraceLine status="running">
        <TraceIcon>
          <LoaderCircleIcon className="animate-spin" />
        </TraceIcon>
        <TraceTitle>Thinking</TraceTitle>
      </TraceLine>
    </Trace>
  );
}

function formatDuration(ms: number) {
  const totalSeconds = Math.max(1, Math.round(ms / 1000));
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`;
}

function Reasoning({
  text,
  running,
  startedAt,
}: {
  text: string;
  running: boolean;
  startedAt?: number;
}) {
  const [open, setOpen] = useState<boolean>();
  const [durationMs, setDurationMs] = useState<number>();
  const startRef = useRef<number | null>(null);
  const finishedRef = useRef(false);

  useEffect(() => {
    if (running) {
      startRef.current ??= startedAt ?? Date.now();
      return;
    }
    if (!finishedRef.current) {
      const start = startRef.current ?? startedAt;
      if (start !== undefined) {
        setDurationMs(Date.now() - start);
      }
      startRef.current = null;
      finishedRef.current = true;
    }
  }, [running, startedAt]);

  const title = running
    ? "Thinking"
    : durationMs !== undefined
      ? `Thought for ${formatDuration(durationMs)}`
      : "Thought";

  return (
    <Trace>
      <TraceCollapsible open={open ?? running} onOpenChange={setOpen}>
        <TraceCollapsibleTrigger>
          <TraceLine status={running ? "running" : undefined}>
            <TraceIcon>
              {running ? (
                <LoaderCircleIcon className="animate-spin" />
              ) : (
                <CircleCheckIcon />
              )}
            </TraceIcon>
            <TraceTitle>{title}</TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent className="text-sm whitespace-pre-wrap">
          {text}
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  );
}
