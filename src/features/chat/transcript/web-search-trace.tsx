import { TraceStep } from "./trace-step";

import {
  searchOutput,
  searchProviders,
  searchQuery,
} from "#/features/settings/web-search/contracts";
import type { ToolCallPart } from "@tanstack/ai";
import { SearchIcon } from "lucide-react";

function readQuery(part: ToolCallPart) {
  try {
    return searchQuery.safeParse(part.input ?? JSON.parse(part.arguments)).data
      ?.query;
  } catch {
    return undefined;
  }
}

export function WebSearchTrace({
  part,
  streaming,
}: {
  part: ToolCallPart;
  streaming: boolean;
}) {
  const query = readQuery(part);
  const result = searchOutput.safeParse(part.output).data;
  const error =
    result?.error ??
    (part.state === "error" ? "Web search failed." : undefined);
  const running = streaming && !result && part.state !== "error";
  const title = running
    ? "Searching the web"
    : error
      ? "Web search failed"
      : result
        ? "Searched the web"
        : "Web search interrupted";

  return (
    <TraceStep
      icon={<SearchIcon />}
      title={query ? `${title} · ${query}` : title}
      status={error ? "error" : running ? "running" : undefined}
      description={result && searchProviders[result.provider]}
      className="space-y-2 text-sm"
    >
      {query && (
        <p>
          <span className="font-medium">Query</span> {query}
        </p>
      )}
      {error && <p>{error}</p>}
      {running && <p>Waiting for search results…</p>}
      {result &&
        !error &&
        (result.sources.length ? (
          <ul className="space-y-2">
            {result.sources.map(
              ({ url, title: sourceTitle, snippet }, index) => (
                <li key={`${index}-${url}`}>
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-foreground underline underline-offset-2"
                  >
                    {sourceTitle || url}
                  </a>
                  {snippet && <p>{snippet}</p>}
                </li>
              ),
            )}
          </ul>
        ) : (
          <p>No sources returned.</p>
        ))}
    </TraceStep>
  );
}
