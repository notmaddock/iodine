import { streamChat } from "#/lib/chat.server";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: ({ request }) => streamChat(request),
    },
  },
});
