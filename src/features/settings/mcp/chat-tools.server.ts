import { allowsProvider } from "#/features/chat/agents";
import type { McpPolicy } from "#/features/chat/agents";
import { mcpCallDetails } from "./contracts";
import { discovery } from "./discovery-settings";
import "@tanstack/react-start/server-only";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import type { Tool } from "@modelcontextprotocol/sdk/types.js";
import { toolDefinition } from "@tanstack/ai";
import type { MCPToolSource } from "@tanstack/ai";
import { connection } from "./connection.server";
import { waitUntil } from "cloudflare:workers";
import { cacheTools, enabledServers } from "./settings.server";
import { catalog, providerBrand } from "./catalog";
import type { ProviderId } from "./catalog";

type ToolSource = MCPToolSource & { name: string; prefix: string };

function chatTool(
  call: (args: Record<string, unknown>) => ReturnType<Client["callTool"]>,
  id: ProviderId,
  tool: Tool,
  index: number,
  prefix: string,
  indexSource?: (text: string) => string,
) {
  const slug = tool.name.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 40);
  const details = {
    server: catalog[id].name,
    brand: providerBrand(id),
    tool: tool.name.slice(0, 512),
  };
  return toolDefinition({
    name: `${prefix}${index}_${slug}`,
    description: `${catalog[id].name} / ${tool.name} — ${tool.description ?? ""}`,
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
    if (indexSource) {
      if (result.isError) return "Tool failed. No source passages available.";
      return indexSource(
        text ||
          (result.structuredContent
            ? JSON.stringify(result.structuredContent)
            : ""),
      );
    }
    return JSON.stringify(result).slice(0, 50000);
  });
}
export async function chatMcpSources(
  user: string,
  signal: AbortSignal,
  policy?: McpPolicy,
  indexSource?: (text: string) => string,
): Promise<ToolSource[]> {
  if (policy?.allow?.length === 0) return [];
  const servers = (await enabledServers(user)).filter(({ id }) =>
    allowsProvider(policy, id),
  );
  return servers.map((server) => {
    let conn: ReturnType<typeof connection> | undefined;
    const prefix = `mcp_${server.id}_`;
    const provider = catalog[server.id];
    let connected: Promise<Client> | undefined;
    let discovered: Promise<Tool[]> | undefined;
    function connect() {
      conn ??= connection(server, signal);
      const { client, transport } = conn;
      return (connected ??= client
        .connect(transport, { signal })
        .then(() => client));
    }
    function updateCache(value: string | null) {
      waitUntil(cacheTools(server, value).catch(() => {}));
    }
    async function discoverRemote() {
      const client = await connect();
      const tools: Tool[] = [];
      const seen = new Set<string>();
      let cursor: string | undefined;
      do {
        const page = await client.listTools({ cursor }, { signal });
        const available =
          "toolNames" in provider
            ? page.tools.filter((tool) =>
                provider.toolNames.includes(tool.name),
              )
            : page.tools;
        tools.push(...available.slice(0, discovery.maxTools - tools.length));
        cursor = page.nextCursor;
        if (cursor && seen.has(cursor)) break;
        if (cursor) seen.add(cursor);
      } while (
        cursor &&
        tools.length < discovery.maxTools &&
        seen.size < discovery.maxPages
      );
      const schemas = JSON.stringify(tools);
      if (new TextEncoder().encode(schemas).length <= discovery.maxCacheBytes)
        updateCache(schemas);
      return tools;
    }
    return {
      name: catalog[server.id].name,
      prefix,
      close: async () => {
        await conn?.close();
      },
      async tools() {
        const tools =
          "tools" in provider
            ? provider.tools
            : server.tools_json &&
                (server.tools_expires ?? 0) * 1000 > Date.now()
              ? (JSON.parse(server.tools_json) as Tool[])
              : await (discovered ??= discoverRemote());
        return tools.map((tool, index) =>
          chatTool(
            async (args) => {
              try {
                const client = await connect();
                return await client.callTool(
                  { name: tool.name, arguments: args },
                  undefined,
                  { signal },
                );
              } catch (error) {
                if (!signal.aborted) updateCache(null);
                throw error;
              }
            },
            server.id,
            tool,
            index,
            prefix,
            indexSource,
          ),
        );
      },
    };
  });
}
