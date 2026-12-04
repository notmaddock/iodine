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
  if (!(await getAuthSession(request))) {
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
  const stream = chat({
    adapter: mistralText(model.id, env.MISTRAL_API_KEY),
    messages: messages.map(({ metadata, parts, ...message }) => ({
      ...message,
      parts: metadata?.attachments.length
        ? [
            ...parts,
            {
              type: "text" as const,
              content: "[Earlier attachments are no longer available.]",
            },
          ]
        : parts,
    })),
    threadId,
    runId,
    abortController,
    wrapFetch: (next) => (input, init) => {
      const body: object = JSON.parse(init?.body as string);
      return next(input, {
        ...init,
        signal,
        body: JSON.stringify({ ...body, reasoning_effort: effort }),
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
