import type { Tool } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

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

type Provider = {
  name: string;
  url: string;
  mode: "none" | "oauth" | "bearer" | "canvas";
  tools?: Tool[];
  toolNames?: string[];
};
export const catalog = {
  canvas: {
    name: "Canvas LMS",
    url: "http://kernelpanic.internal:8819/mcp",
    mode: "canvas",
  },
  github: {
    name: "GitHub",
    url: "https://api.githubcopilot.com/mcp/",
    mode: "oauth",
  },
  githubkey: {
    name: "GitHub (token)",
    url: "https://api.githubcopilot.com/mcp/",
    mode: "bearer",
  },
  cloudflare: {
    name: "Cloudflare",
    url: "https://mcp.cloudflare.com/mcp",
    mode: "oauth",
  },
  firecrawl: {
    name: "Firecrawl",
    url: "https://mcp.firecrawl.dev/v2/mcp-oauth",
    mode: "oauth",
  },
  firecrawlkey: {
    name: "Firecrawl (API key)",
    url: "https://mcp.firecrawl.dev/v2/mcp",
    mode: "bearer",
  },
  wolfram: {
    name: "Wolfram|Alpha",
    tools: [wolframAlpha],
    url: "https://agenttools.wolfram.com/mcp",
    mode: "none",
  },
  wolframkey: {
    name: "Wolfram MCP Service",
    toolNames: [wolframAlpha.name],
    url: "https://services.wolfram.com/api/mcp",
    mode: "bearer",
  },
  langsearch: {
    name: "LangSearch",
    url: "https://mcp.langsearch.com/mcp",
    mode: "bearer",
  },
  tavily: { name: "Tavily", url: "https://mcp.tavily.com/mcp/", mode: "oauth" },
} satisfies Record<string, Provider>;
export type ProviderId = keyof typeof catalog;
export const providerIds = Object.keys(catalog) as ProviderId[];
export const providerId = z.enum(providerIds);
export function providerBrand(id: ProviderId) {
  return catalog[id].name.split(/[ (|]/)[0];
}
