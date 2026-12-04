import { z } from "zod";

export const presets = [
  { name: "GitHub", url: "https://api.githubcopilot.com/mcp/" },
  { name: "Cloudflare", url: "https://mcp.cloudflare.com/mcp" },
];
export const config = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(80),
  url: z.url({ protocol: /^https$/ }).max(2048),
  mode: z.enum(["oauth", "bearer", "none"]),
  enabled: z.boolean(),
});
export type ServerConfig = z.infer<typeof config>;

export function serverBrand(url: string) {
  return (
    presets.find((p) => p.url.replace(/\/$/, "") === url.replace(/\/$/, ""))
      ?.name ?? "custom"
  );
}
export const mcpCallDetails = z.object({
  server: z.string().max(80),
  brand: z.string().max(32),
  tool: z.string().max(512),
  response: z.string().max(8200).optional(),
  failed: z.boolean().optional(),
});
