import start from "@tanstack/react-start/server-entry";
import { DurableObject } from "cloudflare:workers";
import { chatId } from "#/features/chat/chat-history";

export class ChatRun extends DurableObject<Env> {
  async fetch(request: Request) {
    if (!this.ctx.id.name) throw new Error("Missing chat identity");
    const [userId, threadId]: [string, string] = JSON.parse(this.ctx.id.name);
    const { createChatResponse } =
      await import("#/features/chat/chat-run.server");
    return createChatResponse(request, userId, threadId);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const match = /^\/api\/chat\/([^/]+)$/.exec(url.pathname);
    if (!match) return start.fetch(request);
    if (request.method !== "POST") {
      return new Response(null, { status: 405, headers: { Allow: "POST" } });
    }
    const origin = request.headers.get("Origin");
    if (origin && origin !== url.origin)
      return new Response(null, { status: 403 });
    if (
      request.headers
        .get("Content-Type")
        ?.split(";")[0]
        .trim()
        .toLowerCase() !== "application/json"
    )
      return new Response(null, { status: 415 });
    if (!chatId.safeParse(match[1]).success)
      return new Response("Invalid chat ID.", { status: 400 });
    const { getAuthSession } = await import("#/features/auth/auth.server");
    const session = await getAuthSession(request);
    if (!session) return new Response("Sign in to chat.", { status: 401 });
    const stub = env.CHAT_RUNS.getByName(
      JSON.stringify([session.user.id, match[1]]),
    );
    return stub.fetch(request, { signal: request.signal });
  },
} satisfies ExportedHandler<Env>;
