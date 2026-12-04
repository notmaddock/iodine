import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "#/components/ui/trace";
import type { ToolCallPart } from "@tanstack/ai";
import { FileTextIcon } from "lucide-react";
import { directPageTrace } from "../direct-page";

export function DirectPageTrace({
  part,
  streaming,
}: {
  part: ToolCallPart;
  streaming: boolean;
}) {
  const result = directPageTrace.safeParse(part.output).data;
  const opened = result?.pages.filter((page) => !page.error).length ?? 0;
  const running = streaming && !result && part.state !== "error";
  const failed = part.state === "error" || (result && opened === 0);
  const title = running
    ? "Opening pages"
    : failed
      ? "Couldn’t open pages"
      : result
        ? `Opened ${opened} of ${result.pages.length} ${result.pages.length === 1 ? "page" : "pages"}`
        : "Page opening interrupted";

  return (
    <Trace>
      <TraceCollapsible>
        <TraceCollapsibleTrigger>
          <TraceLine
            status={failed ? "error" : running ? "running" : undefined}
          >
            <TraceIcon>
              <FileTextIcon />
            </TraceIcon>
            <TraceTitle>{title}</TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent className="space-y-2 break-all text-sm">
          {running && <p>Waiting for page content…</p>}
          {failed && !result && <p>Iodine couldn’t read the pages.</p>}
          {result?.pages.map(({ url, error, truncated }, index) => (
            <div key={`${index}-${url}`}>
              {error ? (
                <>
                  <p>{url}</p>
                  <p>{error}</p>
                </>
              ) : (
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  {url}
                </a>
              )}
              {truncated && <p>Only the first part of this page was read.</p>}
            </div>
          ))}
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  );
}
