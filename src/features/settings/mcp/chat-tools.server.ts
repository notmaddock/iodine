import "@tanstack/react-start/server-only";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import type { Tool } from "@modelcontextprotocol/sdk/types.js";
import { toolDefinition } from "@tanstack/ai";
import type { MCPToolSource } from "@tanstack/ai";
import { connection } from "./connection.server";
import { enabledServers } from "./settings.server";
import type { ServerConfig } from "./contracts";
import { mcpCallDetails, serverBrand, wolframAuthMode } from "./contracts";

type ServerConfigIdentity = Pick<ServerConfig, "id" | "name" | "url">;
type ToolSource = MCPToolSource & { name: string; prefix: string };

const wolframAlpha: Tool = {
  name: "WolframAlpha",
  description:
    "Query Wolfram|Alpha for calculations, unit conversions, and curated factual data.",
  inputSchema: {
    type: "object",
    properties: {
      query: { type: "string", description: "Wolfram|Alpha query" },
    },
    required: ["query"],
  },
};

const toolCache = new Map<string, { tools: Tool[]; expires: number }>();

function chatTool(
  call: (args: Record<string, unknown>) => ReturnType<Client["callTool"]>,
  server: ServerConfigIdentity,
  tool: Tool,
  index: number,
  prefix: string,
) {
  const slug = tool.name.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 40);
  const details = {
    server: server.name,
    brand: serverBrand(server.url),
    tool: tool.name.slice(0, 512),
  };
  return toolDefinition({
    name: `${prefix}${index}_${slug}`,
    description: `${server.name} / ${tool.name} — ${tool.description ?? ""}`,
    inputSchema: tool.inputSchema,
    resultMetadataSchema: mcpCallDetails,
  }).server(async (args, ctx) => {
    ctx?.setResultMetadata?.(details);
    const result = await call(args as Record<string, unknown>);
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
): Promise<ToolSource[]> {
  const servers = await enabledServers(user);
  return servers.map((server) => {
    const conn = connection(server, signal);
    const prefix = `mcp_${server.id.replaceAll("-", "").slice(0, 12)}_`;
    const wolframMode = wolframAuthMode(server.url);
    const isPublicWolfram = wolframMode === "none" && server.mode === "none";
    const cacheKey = JSON.stringify([user, server.id, server.revision]);
    let connected: Promise<void> | undefined;
    let discovered: Promise<Tool[]> | undefined;
    function connect() {
      return (connected ??= conn.client.connect(conn.transport, { signal }));
    }
    async function discoverRemote() {
      await connect();
      const tools: Tool[] = [];
      const seen = new Set<string>();
      let cursor: string | undefined;
      do {
        const page = await conn.client.listTools({ cursor }, { signal });
        const available = wolframMode
          ? page.tools.filter((tool) => tool.name === wolframAlpha.name)
          : page.tools;
        tools.push(...available.slice(0, 256 - tools.length));
        cursor = page.nextCursor;
        if (cursor && seen.has(cursor)) break;
        if (cursor) seen.add(cursor);
      } while (cursor && tools.length < 256 && seen.size < 32);
      if (tools.length) {
        toolCache.delete(cacheKey);
        toolCache.set(cacheKey, { tools, expires: Date.now() + 60_000 });
        if (toolCache.size > 128) {
          const oldest = toolCache.keys().next().value;
          if (oldest) toolCache.delete(oldest);
        }
      }
      return tools;
    }
    return {
      name: server.name,
      prefix,
      close: async () => {
        if (connected) await conn.close();
      },
      async tools() {
        const cached = toolCache.get(cacheKey);
        const tools = isPublicWolfram
          ? [wolframAlpha]
          : cached && cached.expires > Date.now()
            ? cached.tools
            : await (discovered ??= discoverRemote());
        return tools.map((tool, index) =>
          chatTool(
            async (args) => {
              try {
                if (isPublicWolfram) await connect();
                else await (discovered ??= discoverRemote());
                return await conn.client.callTool(
                  { name: tool.name, arguments: args },
                  undefined,
                  { signal },
                );
              } catch (error) {
                toolCache.delete(cacheKey);
                throw error;
              }
            },
            server,
            tool,
            index,
            prefix,
          ),
        );
      },
    };
  });
}
