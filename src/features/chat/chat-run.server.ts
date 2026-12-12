import { agents } from "./agents";
import { maxToolCallsPerTurn, toolRoundLimits } from "./chat-settings";
import { chatMcpSources } from "#/features/settings/mcp/chat-tools.server";
import { directPageToolName, directPageUrls } from "./direct-page";
import { createDirectPageTool } from "./direct-page.server";
import {
  finalAnswerInstruction,
  getChatSystemPrompts,
} from "#/features/chat/chat-prompt.server";
import { readPreferences } from "#/features/settings/preferences.server";
import {
  attachmentBudget,
  imageLimit,
  supportsAttachment,
} from "#/features/chat/chat-attachments";
import { agentId, chatId, transcript } from "#/features/chat/chat-history";
import { chatModels } from "#/features/chat/chat-models";
import { withChatTitle } from "#/features/chat/chat-title.server";
import {
  chat,
  createModel,
  extendAdapter,
  toServerSentEventsResponse,
} from "@tanstack/ai";
import { createMistralText } from "@tanstack/ai-mistral";
import { env } from "cloudflare:workers";
import { z } from "zod";

const mistralText = extendAdapter(
  createMistralText,
  chatModels.map(({ id, input }) => createModel(id, input)),
);

const chatRequest = z.object({
  messages: transcript,
  threadId: chatId,
  runId: z.string().min(1),
  options: z.object({
    agent: agentId.optional(),
    model: z.string(),
    effort: z.string(),
    requestTitle: z.boolean().optional(),
  }),
});

export async function createChatResponse(
  request: Request,
  userId: string,
  routeId: string,
) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return new Response("Invalid JSON.", { status: 400 });
  }
  const parsed = chatRequest.safeParse(payload);
  if (!parsed.success || parsed.data.threadId !== routeId) {
    return new Response("Invalid chat request.", { status: 400 });
  }
  const { messages, threadId, runId, options } = parsed.data;
  const agent = agents.find(({ id }) => id === options.agent);
  const finish = agent?.finish ?? finalAnswerInstruction;
  const model = chatModels.find(({ id }) => id === options.model);
  const effort = model?.efforts.find((value) => value === options.effort);
  if (!model || !effort) {
    return new Response("Unsupported model or reasoning effort.", {
      status: 400,
    });
  }

  const attachments = messages.flatMap(({ parts }) =>
    parts.filter((part) => part.type === "image" || part.type === "document"),
  );
  if (attachments.some(({ type }) => !supportsAttachment(model, type))) {
    return new Response(
      "This model does not support the attachments in this chat.",
      {
        status: 400,
      },
    );
  }
  if (
    attachments.reduce((size, part) => size + part.source.value.length, 0) >
      attachmentBudget ||
    attachments.filter(({ type }) => type === "image").length > imageLimit
  ) {
    return new Response("Chat attachment limit exceeded.", { status: 400 });
  }

  const abortController = new AbortController();
  const signal = AbortSignal.any([request.signal, abortController.signal]);
  const [preferences, mcp, saved] = await Promise.all([
    readPreferences(userId),
    chatMcpSources(userId, signal, agent?.mcp),
    env.IODINE_DB.prepare(
      "SELECT json_extract(messages, '$.agent') AS agent FROM chat WHERE user_id = ? AND id = ?",
    )
      .bind(userId, threadId)
      .first<{ agent: string | null }>(),
  ]);
  if (saved && saved.agent !== (options.agent ?? null)) {
    return new Response("Start a new chat to change agents.", { status: 409 });
  }
  const latest = messages.at(-1);
  const directUrls =
    preferences.directOpening &&
    (agent?.directOpening ?? true) &&
    latest?.role === "user"
      ? directPageUrls(
          latest.parts
            .flatMap((part) => (part.type === "text" ? [part.content] : []))
            .join("\n"),
        )
      : [];
  const tools = directUrls.length
    ? [createDirectPageTool(directUrls, signal)]
    : [];
  let toolRounds = directUrls.length
    ? toolRoundLimits.directOpening
    : toolRoundLimits.default;
  let toolCalls = 0;
  let requireSource = false;
  let firstModelRequest = true;
  const modelMessages = messages.flatMap(({ metadata, parts, ...message }) => {
    const content = parts
      .filter(
        (part) => part.type !== "tool-call" && part.type !== "tool-result",
      )
      .filter((part) => !agent?.requireSource || part.type === "text");
    if (metadata?.attachments?.length) {
      content.push({
        type: "text",
        content: "[Earlier attachments are no longer available.]",
      });
    }
    return content.length ? [{ ...message, parts: content }] : [];
  });
  const stream = chat({
    adapter: mistralText(model.id, env.MISTRAL_API_KEY),
    messages: modelMessages,
    modelOptions: { parallel_tool_calls: false },
    tools,
    mcp: {
      clients: mcp,
      onDiscoveryError() {
        /* Other servers and ordinary chat remain available. */
      },
    },
    agentLoopStrategy: ({ iterationCount }) => iterationCount <= toolRounds,
    middleware: [
      {
        name: "tool-rounds",
        onBeforeToolCall() {
          if (toolCalls >= maxToolCallsPerTurn) {
            return {
              type: "skip",
              result: finish,
              metadata: { skipped: true },
            };
          }
          toolCalls++;
        },
        onConfig(ctx, config) {
          if (ctx.phase === "init") {
            const mcpNames = mcp
              .filter(({ prefix }) =>
                config.tools.some((tool) => tool.name.startsWith(prefix)),
              )
              .map(({ name }) => name);
            if (mcpNames.length) toolRounds = toolRoundLimits.mcp;
            requireSource = Boolean(agent?.requireSource && mcpNames.length);
            return {
              ...(agent?.requireSource &&
                !requireSource && {
                  messages: [
                    {
                      role: "user" as const,
                      content: "No source tools are available.",
                    },
                  ],
                }),
              systemPrompts: getChatSystemPrompts(
                preferences.generativeUi,
                directUrls.length > 0,
                mcpNames,
                agent,
              ),
            };
          }
          if (
            ctx.phase !== "beforeModel" ||
            (ctx.iteration < toolRounds && toolCalls < maxToolCallsPerTurn)
          )
            return;
          return {
            tools: [],
            systemPrompts: [...config.systemPrompts, finish],
          };
        },
      },
    ],
    threadId,
    runId,
    abortController,
    wrapFetch: (next) => (input, init) => {
      const body: object = JSON.parse(init?.body as string);
      const useSourceFirst = firstModelRequest && requireSource;
      const openPagesFirst = firstModelRequest && directUrls.length > 0;
      firstModelRequest = false;
      return next(input, {
        ...init,
        signal,
        body: JSON.stringify({
          ...body,
          reasoning_effort: effort,
          ...(useSourceFirst && { tool_choice: "required" }),
          ...(openPagesFirst && {
            tool_choice: {
              type: "function",
              function: { name: directPageToolName },
            },
          }),
        }),
      });
    },
  });
  const prompt = messages
    .find(({ role }) => role === "user")
    ?.parts.flatMap((part) => (part.type === "text" ? [part.content] : []))
    .join(" ")
    .trim();
  const responseStream =
    options.requestTitle && prompt
      ? withChatTitle(stream, prompt, signal)
      : stream;
  return toServerSentEventsResponse(responseStream, {
    abortController,
    headers: { "Cache-Control": "private, no-store" },
  });
}
