import { z } from "zod";

export const directPageToolName = "read_url";
export const directPageLimit = 3;
export const directPageTextLimit = 8000;

const pageUrl = z.url({ protocol: /^https?$/ }).max(2048);

export const directPageTrace = z.object({
  pages: z
    .array(
      z.object({
        url: pageUrl,
        error: z.string().max(240).optional(),
        truncated: z.boolean().optional(),
      }),
    )
    .max(directPageLimit),
});

export const directPageOutput = directPageTrace.extend({
  pages: z
    .array(
      directPageTrace.shape.pages.element.extend({
        text: z.string().max(directPageTextLimit).optional(),
      }),
    )
    .max(directPageLimit),
});

export function directPageUrls(text: string) {
  const urls = new Set<string>();
  for (const match of text.matchAll(/https?:\/\/[^\s<>"`]+/gi)) {
    const candidate = match[0].replace(/[.,;!]+$/u, "");
    let end = candidate.length;
    let depth = 0;
    for (let index = 0; index < candidate.length; index++) {
      if (candidate[index] === "(") depth++;
      if (candidate[index] === ")" && --depth < 0) {
        end = index;
        break;
      }
    }
    const parsed = pageUrl.safeParse(candidate.slice(0, end));
    if (parsed.success) urls.add(parsed.data);
    if (urls.size === directPageLimit) break;
  }
  return [...urls];
}
