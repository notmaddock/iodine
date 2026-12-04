import "@tanstack/react-start/server-only";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import type { Tool } from "@modelcontextprotocol/sdk/types.js";
import { toolDefinition } from "@tanstack/ai";
import type { MCPToolSource } from "@tanstack/ai";
import { connection } from "./connection.server";
import { enabledServers } from "./settings.server";
import type { ServerConfig } from "./contracts";
import { mcpCallDetails, serverBrand } from "./contracts";

type ServerConfigIdentity = Pick<ServerConfig, "id" | "name" | "url">;

function chatTool(
  client: Client,
  server: ServerConfigIdentity,
  tool: Tool,
  index: number,
  signal: AbortSignal,
) {
  const prefix = server.id.replaceAll("-", "").slice(0, 12);
  const slug = tool.name.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 40);
  const details = {
    server: server.name,
    brand: serverBrand(server.url),
    tool: tool.name.slice(0, 512),
  };
  return toolDefinition({
    name: `mcp_${prefix}_${index}_${slug}`,
    description: `${server.name} / ${tool.name} — ${tool.description ?? ""}`,
    inputSchema: tool.inputSchema,
    resultMetadataSchema: mcpCallDetails,
  }).server(async (args, ctx) => {
    ctx?.setResultMetadata?.(details);
    const result = await client.callTool(
      {
        name: tool.name,
        arguments: args as Record<string, unknown>,
      },
      undefined,
      { signal },
    );
    const text = Array.isArray(result.content)
      ? result.content
          .flatMap((item) =>
            item.type === "text" && typeof item.text === "string"
              ? [item.text]
              : [],
          )
          .join("\n")
      : "";
    const body =
      text ||
      JSON.stringify(
        result.structuredContent ?? result.content ?? result,
        null,
        2,
      );
    ctx?.setResultMetadata?.({
      ...details,
      response: body.length > 8192 ? body.slice(0, 8192) + "…" : body,
      failed: result.isError === true,
    });
    return JSON.stringify(result).slice(0, 50000);
  });
}
export async function chatMcpSources(
  user: string,
  signal: AbortSignal,
): Promise<MCPToolSource[]> {
  const servers = await enabledServers(user);
  return servers.map((server) => {
    const conn = connection(server, signal);
    return {
      close: conn.close,
      async tools() {
        await conn.client.connect(conn.transport);
        const tools = [];
        const seen = new Set<string>();
        let cursor: string | undefined;
        do {
          const page = await conn.client.listTools({ cursor }, { signal });
          for (const tool of page.tools.slice(0, 256 - tools.length)) {
            tools.push(
              chatTool(conn.client, server, tool, tools.length, signal),
            );
          }
          cursor = page.nextCursor;
          if (cursor && seen.has(cursor)) break;
          if (cursor) seen.add(cursor);
        } while (cursor && tools.length < 256 && seen.size < 32);
        return tools;
      },
    };
  });
}
