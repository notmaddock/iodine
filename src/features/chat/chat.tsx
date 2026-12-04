import { ChatAttachmentCard } from "#/features/chat/chat-attachment";
import { attachmentDataUrl } from "#/features/chat/chat-attachments";
import type { ChatAttachment } from "#/features/chat/chat-attachments";
import { ChatComposer } from "#/features/chat/composer/chat-composer";
import { ChatTranscript } from "#/features/chat/transcript/chat-transcript";
import { SignInButton } from "#/features/auth/sign-in-button";
import { SignInGate } from "#/features/auth/sign-in-gate";
import { Bubble, BubbleContent } from "#/components/ui/bubble";
import { Message, MessageContent } from "#/components/ui/message";
import type { ChatSummary, SavedChat } from "#/features/chat/chat-history";
import {
  chatTitleEvent,
  generatedChatTitle,
  openingPromptTitle,
} from "#/features/chat/chat-history";
import { streamChat } from "#/features/chat/chat.functions";
import { measureChatThroughput } from "#/features/chat/chat-throughput";
import type { ChatThroughput } from "#/features/chat/chat-throughput";
import type { AuthControls } from "#/features/auth/use-auth";
import { useSaveChat } from "#/features/chat/use-save-chat";
import { cn } from "#/lib/utils";
import { useChat } from "@tanstack/ai-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

export function Chat({
  auth,
  draft,
  setDraft,
  widthClassName,
  savedChat,
  threadId,
  onSaved,
  onPreview,
  onTitle,
  onSaveFailed,
  onBusyChange,
  opening,
}: {
  auth: AuthControls;
  draft: string;
  setDraft: (draft: string) => void;
  widthClassName: string;
  savedChat?: SavedChat;
  threadId: string;
  onSaved: (chat: ChatSummary) => void;
  onPreview: (chat: ChatSummary, naming: boolean) => void;
  onTitle: (title?: string) => void;
  onSaveFailed: () => void;
  onBusyChange: (busy: boolean) => void;
  opening: boolean;
}) {
  const [title, setTitle] = useState<string>();
  const measurement = useRef<ReturnType<typeof measureChatThroughput>>(null);
  const [throughputByMessage, setThroughputByMessage] = useState<
    Partial<Record<string, ChatThroughput>>
  >({});
  function showReplyError() {
    onSaveFailed();
    toast.error("Couldn’t generate a reply. Try again.", {
      id: `chat-reply-${threadId}`,
    });
  }

  const { messages, sendMessage, stop, isLoading, error } = useChat({
    fetcher: (input, { signal }) =>
      streamChat({
        data: {
          messages: input.messages,
          threadId: input.threadId,
          runId: input.runId,
          options: input.data,
        },
        signal,
      }),
    threadId,
    initialMessages: savedChat?.messages,
    queue: "drop",
    onChunk: (chunk) => measurement.current?.record(chunk, performance.now()),
    onError: showReplyError,
    onCustomEvent: (name, value) => {
      if (name !== chatTitleEvent) return;
      const result = generatedChatTitle.safeParse(value);
      if (result.success) {
        setTitle(result.data);
        onTitle(result.data);
      } else {
        onTitle();
        toast.error(
          "Couldn’t generate a chat title. Using the opening prompt.",
        );
      }
    },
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

  const { saving, saveFailed } = useSaveChat({
    threadId,
    userId: auth.user?.id,
    initialRevision: savedChat?.revision ?? null,
    title,
    messages,
    isLoading: isLoading || Boolean(error),
    onSaved,
    onSaveFailed,
  });

  useEffect(() => {
    onBusyChange(isLoading || saving);
  }, [isLoading, saving, onBusyChange]);

  const [signInAttachments, setSignInAttachments] =
    useState<ChatAttachment[]>();
  const [turnStartedAt, setTurnStartedAt] = useState<number>();
  const isEmpty = messages.length === 0;
  if (signInAttachments && !auth.isSignedIn) {
    return (
      <main className="min-h-0 overflow-y-auto">
        <div
          className={cn(
            "mx-auto flex w-full flex-col gap-6 px-4 py-6",
            widthClassName,
          )}
        >
          {signInAttachments.map((attachment, index) => (
            <ChatAttachmentCard
              key={index}
              name={attachment.metadata.name}
              image={
                attachment.type === "image"
                  ? attachmentDataUrl(attachment)
                  : undefined
              }
            />
          ))}
          {draft.trim() && (
            <Message align="end" className="text-base">
              <MessageContent>
                <Bubble align="end" variant="secondary">
                  <BubbleContent className="px-4 py-2.5 text-base whitespace-pre-wrap">
                    {draft.trim()}
                  </BubbleContent>
                </Bubble>
              </MessageContent>
            </Message>
          )}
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
        autoFocus={!savedChat}
        isLoading={isLoading}
        disabled={saving || saveFailed || opening || auth.isPending}
        historyAttachments={messages.flatMap(({ parts }) =>
          parts.flatMap((part) =>
            (part.type === "image" || part.type === "document") &&
            part.source.type === "data"
              ? [{ type: part.type, source: part.source }]
              : [],
          ),
        )}
        onSend={(prompt, model, effort, attachments) => {
          if (!auth.isSignedIn) {
            setSignInAttachments(attachments);
            return;
          }
          const requestTitle =
            !savedChat && !title && (isEmpty || Boolean(error));
          if (!savedChat) {
            const firstPrompt = messages
              .find(({ role }) => role === "user")
              ?.parts.flatMap((part) =>
                part.type === "text" ? [part.content] : [],
              )
              .join(" ");
            onPreview(
              {
                id: threadId,
                title:
                  title ??
                  openingPromptTitle(
                    firstPrompt ||
                      prompt ||
                      attachments[0]?.metadata.name ||
                      "Attachment",
                  ),
                updatedAt: Date.now(),
                pinnedAt: null,
              },
              requestTitle,
            );
          }
          setTurnStartedAt(Date.now());
          measurement.current = measureChatThroughput(performance.now());
          const content = attachments.length
            ? {
                content: [
                  ...attachments,
                  ...(prompt
                    ? [{ type: "text" as const, content: prompt }]
                    : []),
                ],
              }
            : prompt;
          void sendMessage(content, {
            body: { model, effort, requestTitle },
          }).catch(showReplyError);
          setDraft("");
        }}
        stop={() => {
          onTitle();
          stop();
        }}
      />
      <div aria-hidden="true" className="min-h-0 overflow-hidden" />
    </main>
  );
}
