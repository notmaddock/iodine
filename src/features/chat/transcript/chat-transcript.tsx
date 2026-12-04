import { useEffect, useState } from "react";
import { listServers } from "#/features/settings/mcp/mcp.functions";
import { ChatMessage } from "#/features/chat/transcript/chat-message";
import { ThinkingIndicator } from "#/features/chat/transcript/thinking-indicator";
import { Message, MessageContent } from "#/components/ui/message";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "#/components/ui/message-scroller";
import type { VersionNavigation } from "#/features/chat/chat-turn-versions";
import type { ChatThroughput } from "#/features/chat/chat-throughput";
import { cn } from "#/lib/utils";
import type { UIMessage } from "@tanstack/ai";

export function ChatTranscript({
  messages,
  isLoading,
  turnStartedAt,
  throughputByMessage,
  widthClassName,
  promptId,
  replyId,
  navigation,
  actionsDisabled,
  onEdit,
  onRegenerate,
}: {
  messages: readonly UIMessage[];
  isLoading: boolean;
  turnStartedAt?: number;
  throughputByMessage: Partial<Record<string, ChatThroughput>>;
  widthClassName: string;
  promptId?: string;
  replyId?: string;
  navigation: { prompt: VersionNavigation; reply: VersionNavigation };
  actionsDisabled: boolean;
  onEdit: (text: string) => void;
  onRegenerate: () => void;
}) {
  // The SDK can emit a separate assistant message for each tool round.
  const turns: { key: string; message: UIMessage }[] = [];
  for (const message of messages) {
    const previous = turns.at(-1);
    if (
      message.role === "assistant" &&
      previous?.message.role === "assistant"
    ) {
      previous.message.parts.push(...message.parts);
      previous.message.id = message.id;
      previous.message.metadata = {
        ...previous.message.metadata,
        ...message.metadata,
      };
    } else
      turns.push({
        key: message.id,
        message: { ...message, parts: [...message.parts] },
      });
  }
  const needsNames = messages.some((message) =>
    message.parts.some(
      (part) =>
        part.type === "tool-call" &&
        part.name.startsWith("mcp_") &&
        !part.resultMetadata,
    ),
  );
  const [servers, setServers] =
    useState<Awaited<ReturnType<typeof listServers>>>();
  useEffect(() => {
    if (!needsNames || servers) return;
    const controller = new AbortController();
    void listServers({ signal: controller.signal }).then(
      (value) => {
        if (!controller.signal.aborted) setServers(value);
      },
      () => {},
    );
    return () => controller.abort();
  }, [needsNames, servers]);
  return (
    <MessageScrollerProvider autoScroll defaultScrollPosition="start">
      <MessageScroller>
        <MessageScrollerViewport
          aria-label="Conversation"
          className="outline-none"
        >
          <MessageScrollerContent
            className={cn("mx-auto w-full gap-6 px-4 py-6", widthClassName)}
          >
            {turns.map(({ message, key }, index) => {
              const isLast = index === turns.length - 1;
              // A version replaces a message in place. Keep the scroller's
              // anchor element mounted while the message content changes.
              return (
                <MessageScrollerItem
                  key={index}
                  messageId={message.id}
                  scrollAnchor={message.role === "user"}
                >
                  <ChatMessage
                    key={key}
                    servers={servers}
                    message={message}
                    streaming={isLoading && isLast}
                    startedAt={isLast ? turnStartedAt : undefined}
                    throughput={throughputByMessage[message.id]}
                    navigation={
                      message.id === promptId
                        ? navigation.prompt
                        : message.id === replyId
                          ? navigation.reply
                          : undefined
                    }
                    actionsDisabled={actionsDisabled}
                    onEdit={message.id === promptId ? onEdit : undefined}
                    onRegenerate={
                      message.id === replyId ? onRegenerate : undefined
                    }
                  />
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
  );
}
