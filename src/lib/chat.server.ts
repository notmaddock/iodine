import { getAuthSession } from "#/lib/auth.server";
import { chatModels } from "#/lib/chat-models";
import {
  chat,
  chatParamsFromRequest,
  createModel,
  extendAdapter,
  toServerSentEventsResponse,
} from "@tanstack/ai";
import { createMistralText } from "@tanstack/ai-mistral";
import { env } from "cloudflare:workers";

const mistralText = extendAdapter(
  createMistralText,
  chatModels.map(({ id }) => createModel(id, ["text"])),
);

export async function streamChat(request: Request) {
  if (!(await getAuthSession(request))) {
    return new Response("Sign in to chat.", { status: 401 });
  }
  if (
    request.headers.get("content-type")?.split(";")[0] !== "application/json"
  ) {
    return new Response("Expected JSON.", { status: 415 });
  }

  const { messages, threadId, runId, forwardedProps } =
    await chatParamsFromRequest(request);
  const model = chatModels.find(({ id }) => id === forwardedProps.model);
  const effort = model?.efforts.find(
    (value) => value === forwardedProps.effort,
  );
  if (!model || !effort) {
    return new Response("Unsupported model or reasoning effort.", {
      status: 400,
    });
  }

  const abortController = new AbortController();
  const signal = AbortSignal.any([request.signal, abortController.signal]);
  const stream = chat({
    adapter: mistralText(model.id, env.MISTRAL_API_KEY),
    messages,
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
  return toServerSentEventsResponse(stream, { abortController });
}
