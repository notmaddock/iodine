import { z } from "zod";

export const searchProviders = {
  langsearch: "LangSearch",
  tavily: "Tavily",
} as const;

export const searchProvider = z.enum(["langsearch", "tavily"]);
export type SearchProvider = z.infer<typeof searchProvider>;

export const searchQuery = z.object({
  query: z.string().trim().min(1).max(400),
});

export const searchToolName = "web_search";

export const searchSource = z.object({
  title: z.string().max(300),
  url: z.url({ protocol: /^https?$/ }).max(2048),
  snippet: z.string().max(650),
});

export const searchOutput = z.object({
  provider: searchProvider,
  sources: z.array(searchSource).max(5),
  error: z.string().max(240).optional(),
});

export type SearchOutput = z.infer<typeof searchOutput>;
