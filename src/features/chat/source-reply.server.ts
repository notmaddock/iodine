import { EventType } from "@tanstack/ai";
import type { StreamChunk } from "@tanstack/ai";

const refusal = "I couldn’t verify an answer in Canvas LMS.";

// The model selects passages. Only the original server-side text reaches the reply.
export function createSourceReply() {
  const passages: string[] = [];

  function indexSource(text: string) {
    let body = text;
    try {
      const data: unknown = JSON.parse(text);
      if (data && typeof data === "object")
        body = JSON.stringify(data, null, 2);
    } catch {
      // Plain text is also a valid MCP response.
    }
    const lines = [];
    let remaining = 50000;
    for (const line of body.split(/\r?\n/)) {
      const excerpt = line.trim();
      if (!excerpt || /^[[\]{},]+$/.test(excerpt)) continue;
      const numbered = `[${passages.length + 1}] ${excerpt}`;
      remaining -= numbered.length + 1;
      if (remaining < 0) break;
      passages.push(excerpt);
      lines.push(numbered);
    }
    return lines.join("\n") || "No source passages available.";
  }

  function render(selection: string) {
    const ids = selection.trim();
    if (!/^\d+(?:\s*,\s*\d+){0,29}$/.test(ids)) return refusal;
    const excerpts = [...new Set(ids.split(",").map(Number))].map(
      (id) => passages[id - 1],
    );
    if (excerpts.some((text) => !text)) return refusal;
    // Quote Canvas content literally, including any embedded Markdown or HTML.
    return excerpts
      .map((text) => "> " + text.replace(/([!-/:-@[-`{-~])/g, "\\$1"))
      .join("\n\n");
  }

  async function* filter(
    stream: AsyncIterable<StreamChunk>,
  ): AsyncGenerator<StreamChunk> {
    let selection = "";
    let messageId = "";
    for await (const chunk of stream) {
      if (chunk.type === "TEXT_MESSAGE_START") {
        selection = "";
        messageId = chunk.messageId;
        continue;
      }
      if (chunk.type === "TEXT_MESSAGE_CONTENT") {
        selection += chunk.delta;
        continue;
      }
      // Forward tool traces and lifecycle events only. Raw reasoning, text
      // and message snapshots must never bypass passage selection.
      if (
        !chunk.type.startsWith("TOOL_CALL_") &&
        !chunk.type.startsWith("RUN_")
      )
        continue;
      if (chunk.type === "RUN_FINISHED") {
        const reason =
          chunk.finishReason ?? chunk.metadata?.tanstack?.finishReason;
        if (reason !== "tool_calls" || chunk.metadata?.tanstack?.loopStopped) {
          messageId ||= crypto.randomUUID();
          yield {
            type: EventType.TEXT_MESSAGE_START,
            messageId,
            role: "assistant",
          };
          yield {
            type: EventType.TEXT_MESSAGE_CONTENT,
            messageId,
            delta: render(selection),
          };
          yield { type: EventType.TEXT_MESSAGE_END, messageId };
        }
        selection = "";
        messageId = "";
      }
      yield chunk;
    }
  }
  return { indexSource, filter };
}
