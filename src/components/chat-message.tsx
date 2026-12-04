import { MarkdownCode } from "#/components/markdown-code";
import { MessageActions } from "#/components/message-actions";
import { Reasoning } from "#/components/reasoning";
import { ThinkingIndicator } from "#/components/thinking-indicator";
import { Bubble, BubbleContent } from "#/components/ui/bubble";
import { Message, MessageContent } from "#/components/ui/message";
import { MessageScrollerItem } from "#/components/ui/message-scroller";
import type { ChatThroughput } from "#/lib/chat-throughput";
import { createMathPlugin } from "@streamdown/math";
import type { UIMessage } from "@tanstack/ai";
import { parseMarkdownIntoBlocks, Streamdown } from "streamdown";

const markdownComponents = { code: MarkdownCode };
const markdownPlugins = {
  math: createMathPlugin({ singleDollarTextMath: true }),
};

function parseChatMarkdown(markdown: string) {
  return parseMarkdownIntoBlocks(markdown).map((block) =>
    // A standalone one-line double-dollar expression should use display math.
    block.replace(
      /^ {0,3}\$\$((?:\\[^\r\n]|[^$\\\r\n]|\$(?!\$))+)\$\$([\t \r\n]*)$/,
      (_, equation: string, trailingWhitespace: string) =>
        `$$\n${equation}\n$$${trailingWhitespace}`,
    ),
  );
}

export function ChatMessage({
  message,
  streaming,
  startedAt,
  throughput,
}: {
  message: UIMessage;
  streaming: boolean;
  startedAt?: number;
  throughput?: ChatThroughput;
}) {
  const user = message.role === "user";

  const reply = user
    ? ""
    : message.parts
        .flatMap((part) => (part.type === "text" ? [part.content] : []))
        .join("\n\n");
  const hasVisiblePart = message.parts.some(
    (part) =>
      (part.type === "thinking" || part.type === "text") &&
      Boolean(part.content),
  );
  const thinking =
    streaming && !message.parts.some((part) => part.type === "text");
  return (
    <MessageScrollerItem messageId={message.id} scrollAnchor={user}>
      <Message align={user ? "end" : "start"} className="text-base">
        <MessageContent className="gap-3">
          {!user && streaming && !hasVisiblePart && <ThinkingIndicator />}
          {message.parts.map((part, index) => {
            if (part.type === "thinking" && part.content) {
              return (
                <Reasoning
                  key={index}
                  text={part.content}
                  running={thinking}
                  startedAt={startedAt}
                />
              );
            }
            if (part.type !== "text") return null;
            return user ? (
              <Bubble key={index} align="end" variant="secondary">
                <BubbleContent className="px-4 py-2.5 text-base whitespace-pre-wrap">
                  {part.content}
                </BubbleContent>
              </Bubble>
            ) : (
              <Streamdown
                key={index}
                isAnimating={streaming}
                components={markdownComponents}
                plugins={markdownPlugins}
                parseMarkdownIntoBlocksFn={parseChatMarkdown}
                codeBlockMaxHeight={0}
                tableMaxHeight={0}
                lineNumbers={false}
                className="chat-markdown min-w-0 leading-relaxed break-words"
              >
                {part.content}
              </Streamdown>
            );
          })}
          {!user && !streaming && (reply || throughput) && (
            <MessageActions text={reply} throughput={throughput} />
          )}
        </MessageContent>
      </Message>
    </MessageScrollerItem>
  );
}
