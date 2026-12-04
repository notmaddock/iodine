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
import type { ChatThroughput } from "#/features/chat/chat-throughput";
import { cn } from "#/lib/utils";
import type { UIMessage } from "@tanstack/ai";

export function ChatTranscript({
  messages,
  isLoading,
  turnStartedAt,
  throughputByMessage,
  widthClassName,
}: {
  messages: readonly UIMessage[];
  isLoading: boolean;
  turnStartedAt?: number;
  throughputByMessage: Partial<Record<string, ChatThroughput>>;
  widthClassName: string;
}) {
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
            {messages.map((message) => {
              const isLast = message === messages.at(-1);
              return (
                <ChatMessage
                  key={message.id}
                  message={message}
                  streaming={isLoading && isLast}
                  startedAt={isLast ? turnStartedAt : undefined}
                  throughput={throughputByMessage[message.id]}
                />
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
