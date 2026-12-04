import { createFileRoute } from "@tanstack/react-router";
import { getAuthSession } from "#/features/auth/auth.server";
import { finish } from "#/features/settings/mcp/connection.server";

export const Route = createFileRoute("/api/mcp/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const session = await getAuthSession(request);
        const params = new URL(request.url).searchParams;
        const code = params.get("code"),
          state = params.get("state");
        const headers = {
          "Cache-Control": "no-store",
          "Referrer-Policy": "no-referrer",
        };
        if (session && code && state) {
          try {
            await finish(session.user.id, state, code);
            return new Response(null, {
              status: 303,
              headers: { ...headers, Location: "/" },
            });
          } catch {
            // Show a generic error without exposing provider details
          }
        }
        return new Response(
          "Authorization was unsuccessful. Open MCP settings and connect again.",
          { status: 400, headers },
        );
      },
    },
  },
});
