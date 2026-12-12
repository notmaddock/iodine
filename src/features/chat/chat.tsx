import type { AgentId } from "./agents";
import { ChatAttachmentCard } from "#/features/chat/chat-attachment";
import {
  attachmentPreview,
  supportsAttachment,
} from "#/features/chat/chat-attachments";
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
import { measureChatThroughput } from "#/features/chat/chat-throughput";
import type { ChatThroughput } from "#/features/chat/chat-throughput";
import type { AuthControls } from "#/features/auth/use-auth";
import { useSaveChat } from "#/features/chat/use-save-chat";
import { cn } from "#/lib/utils";
import { chatModels } from "#/features/chat/chat-models";
import type { ChatModel } from "#/features/chat/chat-models";
import { turnNavigation } from "#/features/chat/chat-turn-versions";
import type { TurnVersions } from "#/features/chat/chat-turn-versions";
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
  const [agent, setAgent] = useState<AgentId | undefined>(savedChat?.agent);
  const [model, setModel] = useState<ChatModel>(chatModels[0]);
  const [effortIndex, setEffortIndex] = useState(0);
  const effort = model.efforts[effortIndex];
  const [versions, setVersions] = useState<TurnVersions | undefined>(
    savedChat?.versions,
  );
  const [revising, setRevising] = useState(false);
  const [restored, setRestored] = useState(false);
  const revisionRun = useRef<{
    agent: AgentId | undefined;
    model: string;
    effort: string;
    finished: boolean;
    interrupted: boolean;
  }>(null);
  const measurement = useRef<ReturnType<typeof measureChatThroughput>>(null);
  const [throughputByMessage, setThroughputByMessage] = useState<
    Partial<Record<string, ChatThroughput>>
  >({});
  function showReplyError() {
    if (revisionRun.current) revisionRun.current.interrupted = true;
    else onSaveFailed();
    toast.error("Couldn’t generate a reply. Try again.", {
      id: `chat-reply-${threadId}`,
    });
  }

  const { messages, sendMessage, stop, isLoading, error, reload, setMessages } =
    useChat({
      fetcher: (input, { signal }) =>
        fetch(`/api/chat/${threadId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: input.messages,
            threadId: input.threadId,
            runId: input.runId,
            options: revisionRun.current
              ? {
                  agent: revisionRun.current.agent,
                  model: revisionRun.current.model,
                  effort: revisionRun.current.effort,
                }
              : input.data,
          }),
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
        if (revisionRun.current) revisionRun.current.finished = true;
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
    agent,
    threadId,
    userId: auth.user?.id,
    throughputByMessage,
    initialRevision: savedChat?.revision ?? null,
    title,
    messages,
    versions,
    isLoading: isLoading || revising || (Boolean(error) && !restored),
    onSaved,
    onSaveFailed,
  });

  useEffect(() => {
    onBusyChange(isLoading || revising || saving);
  }, [isLoading, revising, saving, onBusyChange]);

  const [signInAttachments, setSignInAttachments] =
    useState<ChatAttachment[]>();
  const [turnStartedAt, setTurnStartedAt] = useState<number>();
  const isEmpty = messages.length === 0;
  const actionsDisabled =
    isLoading ||
    revising ||
    saving ||
    saveFailed ||
    opening ||
    auth.isPending ||
    !auth.isSignedIn;
  let userIndex = messages.length - 1;
  while (userIndex >= 0 && messages[userIndex].role !== "user") userIndex--;
  const prompt = userIndex >= 0 ? messages[userIndex] : undefined;
  const reply = messages.at(-1);
  const currentTurn = messages.slice(userIndex);
  const activeIndex = versions?.index ?? 0;
  const turns = [...(versions?.alternatives ?? [])];
  turns.splice(activeIndex, 0, currentTurn);

  const navigation = turnNavigation(turns, activeIndex, (index) => {
    if (actionsDisabled || index === undefined || index === activeIndex) return;
    const turn = turns.at(index);
    if (!turn) return;
    setVersions({ index, alternatives: turns.filter((_, i) => i !== index) });
    setTurnStartedAt(undefined);
    setMessages([...messages.slice(0, userIndex), ...turn]);
  });

  async function revisePrompt(text?: string) {
    if (actionsDisabled || revisionRun.current || !prompt) return;
    if (
      messages.some(({ parts }) =>
        parts.some(
          (part) =>
            (part.type === "image" || part.type === "document") &&
            !supportsAttachment(model, part.type),
        ),
      )
    ) {
      toast.error("Choose a model that supports the attachments in this chat.");
      return;
    }

    const run = {
      agent,
      model: model.id,
      effort,
      finished: false,
      interrupted: false,
    };
    revisionRun.current = run;
    setRevising(true);
    setRestored(false);
    setTurnStartedAt(Date.now());
    measurement.current = measureChatThroughput(performance.now());
    if (text !== undefined) {
      setMessages([
        ...messages.slice(0, userIndex),
        {
          ...prompt,
          id: crypto.randomUUID(),
          parts: [
            ...prompt.parts.filter(({ type }) => type !== "text"),
            { type: "text", content: text },
          ],
        },
      ]);
    }
    try {
      await reload();
    } catch {
      showReplyError();
    } finally {
      if (run.finished && !run.interrupted) {
        setVersions({ index: turns.length, alternatives: turns });
      } else {
        setMessages(messages);
        setRestored(true);
        setTurnStartedAt(undefined);
      }
      measurement.current = null;
      revisionRun.current = null;
      setRevising(false);
    }
  }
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
              image={attachmentPreview(attachment.type, attachment.source)}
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
          promptId={revising ? undefined : prompt?.id}
          replyId={
            !revising && reply?.role === "assistant" ? reply.id : undefined
          }
          navigation={navigation}
          actionsDisabled={actionsDisabled}
          onEdit={(text) => void revisePrompt(text)}
          onRegenerate={() => void revisePrompt()}
        />
      )}

      <ChatComposer
        draft={draft}
        setDraft={setDraft}
        isEmpty={isEmpty}
        autoFocus={!savedChat}
        isLoading={isLoading}
        disabled={revising || saving || saveFailed || opening || auth.isPending}
        agent={agent}
        onAgentChange={setAgent}
        model={model}
        effortIndex={effortIndex}
        onModelChange={setModel}
        onEffortChange={setEffortIndex}
        historyAttachments={messages.flatMap(({ parts }) =>
          parts.flatMap((part) =>
            (part.type === "image" || part.type === "document") &&
            part.source.type === "data"
              ? [{ type: part.type, source: part.source }]
              : [],
          ),
        )}
        onSend={(text, attachments) => {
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
                      text ||
                      attachments[0]?.metadata.name ||
                      "Attachment",
                  ),
                updatedAt: Date.now(),
                pinnedAt: null,
              },
              requestTitle,
            );
          }
          setVersions(undefined);
          setRestored(false);
          setTurnStartedAt(Date.now());
          measurement.current = measureChatThroughput(performance.now());
          const content = attachments.length
            ? {
                content: [
                  ...attachments,
                  ...(text ? [{ type: "text" as const, content: text }] : []),
                ],
              }
            : text;
          void sendMessage(content, {
            body: { agent, model: model.id, effort, requestTitle },
          }).catch(showReplyError);
          setDraft("");
        }}
        stop={() => {
          if (revisionRun.current) revisionRun.current.interrupted = true;
          onTitle();
          stop();
        }}
      />
      <div aria-hidden="true" className="min-h-0 overflow-hidden" />
    </main>
  );
}
