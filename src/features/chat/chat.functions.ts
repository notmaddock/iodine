import { chatMcpSources } from "#/features/settings/mcp/chat-tools.server";
import { directPageToolName, directPageUrls } from "./direct-page";
import { createDirectPageTool } from "./direct-page.server";
import { getChatSystemPrompts } from "#/features/chat/chat-prompt.server";
import { readGenerativeUiSetting } from "#/features/settings/generative-ui/settings.server";
import {
  getSearchConnection,
  readSearchSettings,
} from "#/features/settings/web-search/settings.server";
import { createWebSearchTool } from "#/features/chat/web-search-tool.server";
import {
  attachmentBudget,
  imageLimit,
  supportsAttachment,
} from "#/features/chat/chat-attachments";
import { getAuthSession } from "#/features/auth/auth.server";
import { chatId, transcript } from "#/features/chat/chat-history";
import { chatModels } from "#/features/chat/chat-models";
import { withChatTitle } from "#/features/chat/chat-title.server";
import {
  chat,
  createModel,
  extendAdapter,
  toServerSentEventsResponse,
} from "@tanstack/ai";
import { createMistralText } from "@tanstack/ai-mistral";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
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
    model: z.string(),
    effort: z.string(),
    requestTitle: z.boolean().optional(),
  }),
});

export const streamChat = createServerFn({ method: "POST" })
  .validator((input: unknown) => chatRequest.parse(input))
  .handler(({ data }) => createChatResponse(getRequest(), data));

async function createChatResponse(
  request: Request,
  { messages, threadId, runId, options }: z.output<typeof chatRequest>,
) {
  const session = await getAuthSession(request);
  if (!session) {
    return new Response("Sign in to chat.", { status: 401 });
  }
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
  const [searchSettings, generativeUiEnabled] = await Promise.all([
    readSearchSettings(session.user.id),
    readGenerativeUiSetting(session.user.id),
  ]);
  const connection = await getSearchConnection(session.user.id, searchSettings);
  const latest = messages.at(-1);
  const directUrls =
    searchSettings?.allow_direct_opening === 1 && latest?.role === "user"
      ? directPageUrls(
          latest.parts
            .flatMap((part) => (part.type === "text" ? [part.content] : []))
            .join("\n"),
        )
      : [];
  const mcp = await chatMcpSources(session.user.id, signal);
  const tools = [
    ...(directUrls.length ? [createDirectPageTool(directUrls, signal)] : []),
    ...(connection ? [createWebSearchTool(connection, signal)] : []),
  ];
  let toolRounds = directUrls.length ? 5 : 4;
  let firstModelRequest = true;
  const modelMessages = messages.flatMap(({ metadata, parts, ...message }) => {
    const content = parts.filter(
      (part) => part.type !== "tool-call" && part.type !== "tool-result",
    );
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
        onConfig(ctx, config) {
          if (ctx.phase === "init") {
            const mcpNames = mcp
              .filter(({ prefix }) =>
                config.tools.some((tool) => tool.name.startsWith(prefix)),
              )
              .map(({ name }) => name);
            if (mcpNames.length) toolRounds = 12;
            return {
              systemPrompts: getChatSystemPrompts(
                Boolean(connection),
                generativeUiEnabled,
                directUrls.length > 0,
                mcpNames,
              ),
            };
          }
          if (ctx.phase !== "beforeModel" || ctx.iteration !== toolRounds)
            return;
          return {
            tools: [],
            systemPrompts: [
              ...config.systemPrompts,
              "Write your final answer now using the tool results already collected. Report verified findings and identify any requested data you could not retrieve.",
            ],
          };
        },
      },
    ],
    threadId,
    runId,
    abortController,
    wrapFetch: (next) => (input, init) => {
      const body: object = JSON.parse(init?.body as string);
      const openPagesFirst = firstModelRequest && directUrls.length > 0;
      firstModelRequest = false;
      return next(input, {
        ...init,
        signal,
        body: JSON.stringify({
          ...body,
          reasoning_effort: effort,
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
