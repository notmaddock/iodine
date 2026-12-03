import { ChatComposer } from "#/components/chat-composer";
import { ChatTranscript } from "#/components/chat-transcript";
import { SignInButton } from "#/components/sign-in-button";
import { SignInGate } from "#/components/sign-in-gate";
import { Bubble, BubbleContent } from "#/components/ui/bubble";
import { Message, MessageContent } from "#/components/ui/message";
import type { ChatSummary, SavedChat } from "#/lib/chat-history";
import { measureChatThroughput } from "#/lib/chat-throughput";
import type { ChatThroughput } from "#/lib/chat-throughput";
import type { AuthControls } from "#/lib/use-auth";
import { useSaveChat } from "#/lib/use-save-chat";
import { cn } from "#/lib/utils";
import { fetchServerSentEvents, useChat } from "@tanstack/ai-react";
import { useEffect, useRef, useState } from "react";

const connection = fetchServerSentEvents("/api/chat");

export function Chat({
  auth,
  draft,
  setDraft,
  widthClassName,
  savedChat,
  onSaved,
  onBusyChange,
  opening,
}: {
  auth: AuthControls;
  draft: string;
  setDraft: (draft: string) => void;
  widthClassName: string;
  savedChat?: SavedChat;
  onSaved: (chat: ChatSummary) => void;
  onBusyChange: (busy: boolean) => void;
  opening: boolean;
}) {
  const [threadId] = useState(() => savedChat?.id ?? crypto.randomUUID());
  const measurement = useRef<ReturnType<typeof measureChatThroughput>>(null);
  const [throughputByMessage, setThroughputByMessage] = useState<
    Partial<Record<string, ChatThroughput>>
  >({});
  const { messages, sendMessage, stop, isLoading, error } = useChat({
    connection,
    threadId,
    initialMessages: savedChat?.messages,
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

  const { saving, saveError, retrySave } = useSaveChat({
    threadId,
    userId: auth.user?.id,
    initialRevision: savedChat?.revision ?? null,
    messages,
    isLoading,
    onSaved,
  });

  useEffect(() => {
    onBusyChange(isLoading || saving);
  }, [isLoading, saving, onBusyChange]);

  const [showSignIn, setShowSignIn] = useState(false);
  const [turnStartedAt, setTurnStartedAt] = useState<number>();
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
                  {draft.trim()}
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
        <ChatTranscript
          messages={messages}
          isLoading={isLoading}
          turnStartedAt={turnStartedAt}
          throughputByMessage={throughputByMessage}
          widthClassName={widthClassName}
        />
      )}

      <ChatComposer
        draft={draft}
        setDraft={setDraft}
        isEmpty={isEmpty}
        isLoading={isLoading}
        disabled={saving || Boolean(saveError) || opening || auth.isPending}
        generationFailed={Boolean(error)}
        saveError={saveError}
        retrySave={retrySave}
        onSend={(prompt, model, effort) => {
          if (!auth.isSignedIn) {
            setShowSignIn(true);
            return;
          }
          setTurnStartedAt(Date.now());
          measurement.current = measureChatThroughput(performance.now());
          void sendMessage(prompt, { body: { model, effort } });
          setDraft("");
        }}
        stop={stop}
      />
      <div aria-hidden="true" className="min-h-0 overflow-hidden" />
    </main>
  );
}
