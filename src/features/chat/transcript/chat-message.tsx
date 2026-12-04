import { directPageToolName } from "../direct-page";
import { DirectPageTrace } from "./direct-page-trace";
import { WebSearchTrace } from "#/features/chat/transcript/web-search-trace";
import { searchToolName } from "#/features/settings/web-search/contracts";
import { attachmentLabel } from "#/features/chat/chat-attachments";
import { Button } from "#/components/ui/button";
import { Textarea } from "#/components/ui/textarea";
import type { VersionNavigation } from "#/features/chat/chat-turn-versions";
import { useState } from "react";
import { z } from "zod";
import { ChatAttachmentCard } from "#/features/chat/chat-attachment";
import { MarkdownCode } from "#/features/chat/transcript/markdown-code";
import { MessageActions } from "#/features/chat/transcript/message-actions";
import { Reasoning } from "#/features/chat/transcript/reasoning";
import { ThinkingIndicator } from "#/features/chat/transcript/thinking-indicator";
import { Bubble, BubbleContent } from "#/components/ui/bubble";
import { Message, MessageContent } from "#/components/ui/message";
import type { ChatThroughput } from "#/features/chat/chat-throughput";
import { useResolvedTheme } from "#/lib/theme";
import { createMathPlugin } from "@streamdown/math";
import type { UIMessage } from "@tanstack/ai";
import type { DiagramPlugin } from "streamdown";
import { parseMarkdownIntoBlocks, Streamdown } from "streamdown";

const savedAttachments = z.array(attachmentLabel);

async function loadMermaidPlugin(): Promise<DiagramPlugin> {
  const [{ mermaid: plugin }, { default: engine }, { default: elkLayouts }] =
    await Promise.all([
      import("@streamdown/mermaid"),
      import("mermaid"),
      import("@mermaid-js/layout-elk"),
    ]);
  engine.registerLayoutLoaders(elkLayouts);
  return plugin;
}

let mermaidPlugin: Promise<DiagramPlugin> | undefined;

const mermaid: DiagramPlugin = {
  name: "mermaid",
  type: "diagram",
  language: "mermaid",
  getMermaid(config) {
    return {
      initialize(nextConfig) {
        config = nextConfig;
      },
      async render(id, source) {
        // Streamdown recognizes the fence on the server and renders it on demand in the browser.
        if (import.meta.env.SSR) {
          throw new Error("Mermaid rendering requires a browser.");
        }
        const plugin = await (mermaidPlugin ??= loadMermaidPlugin().catch(
          (error) => {
            mermaidPlugin = undefined;
            throw error;
          },
        ));
        return plugin.getMermaid(config).render(id, source);
      },
    };
  },
};

const markdownComponents = { code: MarkdownCode };
const markdownPlugins = {
  math: createMathPlugin({ singleDollarTextMath: true }),
  mermaid,
};
// Streamdown's memo comparison tracks plugins, but omits the Mermaid options.
const darkMarkdownPlugins = { ...markdownPlugins };
const lightMermaid = {
  config: {
    layout: "elk",
    theme: "base",
    fontFamily: "Geist Variable, sans-serif",
    themeVariables: {
      background: "#f8f6fc",
      primaryColor: "#eae3f6",
      primaryTextColor: "#302749",
      primaryBorderColor: "#8b72b6",
      lineColor: "#6b568a",
      textColor: "#302749",
      edgeLabelBackground: "#f8f6fc",
    },
  },
};
const darkMermaid = {
  config: {
    ...lightMermaid.config,
    themeVariables: {
      darkMode: true,
      background: "#242033",
      primaryColor: "#3f315b",
      primaryTextColor: "#eee8fa",
      primaryBorderColor: "#a78bd6",
      lineColor: "#c2aedf",
      textColor: "#eee8fa",
      edgeLabelBackground: "#242033",
    },
  },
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
  navigation,
  actionsDisabled,
  onEdit,
  onRegenerate,
}: {
  message: UIMessage;
  streaming: boolean;
  startedAt?: number;
  throughput?: ChatThroughput;
  navigation?: VersionNavigation;
  actionsDisabled: boolean;
  onEdit?: (text: string) => void;
  onRegenerate?: () => void;
}) {
  const theme = useResolvedTheme();
  const user = message.role === "user";
  const attachments = savedAttachments.safeParse(message.metadata?.attachments);

  const [edit, setEdit] = useState<string>();
  const editing = edit !== undefined && Boolean(onEdit);
  const text = message.parts
    .flatMap((part) => (part.type === "text" ? [part.content] : []))
    .join("\n\n");
  const hasVisiblePart = message.parts.some(
    (part) =>
      (part.type === "tool-call" &&
        (part.name === searchToolName || part.name === directPageToolName)) ||
      ((part.type === "thinking" || part.type === "text") &&
        Boolean(part.content)),
  );
  const thinking =
    streaming && !message.parts.some((part) => part.type === "text");
  return (
    <Message align={user ? "end" : "start"} className="text-base">
      <MessageContent className="gap-3">
        {!user && streaming && !hasVisiblePart && <ThinkingIndicator />}
        {user &&
          attachments.data?.map(({ name, type }, index) => (
            <ChatAttachmentCard
              key={`saved-${index}`}
              name={name}
              savedType={type}
            />
          ))}
        {message.parts.map((part, index) => {
          if (part.type === "tool-call" && part.name === searchToolName) {
            return (
              <WebSearchTrace key={part.id} part={part} streaming={streaming} />
            );
          }
          if (part.type === "tool-call" && part.name === directPageToolName) {
            return (
              <DirectPageTrace
                key={part.id}
                part={part}
                streaming={streaming}
              />
            );
          }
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
          if (
            user &&
            (part.type === "image" || part.type === "document") &&
            part.source.type === "data"
          ) {
            const name =
              part.metadata &&
              typeof part.metadata === "object" &&
              "name" in part.metadata &&
              typeof part.metadata.name === "string"
                ? part.metadata.name
                : part.type === "image"
                  ? "Attached image"
                  : "Attached PDF";
            return (
              <ChatAttachmentCard
                key={index}
                name={name}
                image={
                  part.type === "image"
                    ? `data:${part.source.mimeType};base64,${part.source.value}`
                    : undefined
                }
              />
            );
          }
          if (part.type !== "text" || editing) return null;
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
              plugins={theme === "dark" ? darkMarkdownPlugins : markdownPlugins}
              mermaid={theme === "dark" ? darkMermaid : lightMermaid}
              parseMarkdownIntoBlocksFn={parseChatMarkdown}
              codeBlockMaxHeight={0}
              tableMaxHeight={0}
              lineNumbers={false}
              animated
              className="chat-markdown min-w-0 leading-relaxed break-words"
            >
              {part.content}
            </Streamdown>
          );
        })}
        {editing ? (
          <form
            className="grid w-full min-w-0 gap-2 sm:min-w-96"
            onSubmit={(event) => {
              event.preventDefault();
              const value = edit.trim();
              if (actionsDisabled || !value || value === text || !onEdit)
                return;
              onEdit(value);
              setEdit(undefined);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") setEdit(undefined);
            }}
          >
            <Textarea
              aria-label="Edit message"
              autoFocus
              rows={3}
              value={edit}
              onChange={(event) => setEdit(event.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setEdit(undefined)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={
                  actionsDisabled || !edit.trim() || edit.trim() === text
                }
              >
                Send edit
              </Button>
            </div>
          </form>
        ) : (
          !streaming &&
          (text || throughput || onRegenerate || navigation) && (
            <MessageActions
              text={text}
              user={user}
              throughput={throughput}
              navigation={navigation}
              disabled={actionsDisabled}
              onEdit={onEdit ? () => setEdit(text) : undefined}
              onRegenerate={onRegenerate}
            />
          )
        )}
      </MessageContent>
    </Message>
  );
}
