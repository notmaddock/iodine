import type { ServerConfig } from "#/features/settings/mcp/contracts";
import { McpCallTrace } from "./mcp-call-trace";
import { TraceStep } from "./trace-step";
import type { UIMessage } from "@tanstack/ai";
import { directPageToolName } from "../direct-page";
import { DirectPageTrace } from "./direct-page-trace";
import { WebSearchTrace } from "./web-search-trace";
import { searchToolName } from "#/features/settings/web-search/contracts";
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "#/components/ui/trace";
import { BrainIcon, CircleCheckIcon, LoaderCircleIcon } from "lucide-react";
import { useEffect, useState } from "react";

function formatDuration(ms: number) {
  const totalSeconds = Math.max(1, Math.round(ms / 1000));
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`;
}

type Part = UIMessage["parts"][number];
type Step = Extract<Part, { type: "thinking" | "tool-call" }>;
export function isWorkStep(part: Part): part is Step {
  return (
    (part.type === "thinking" && Boolean(part.content)) ||
    (part.type === "tool-call" &&
      (part.name === directPageToolName ||
        part.name === searchToolName ||
        part.name.startsWith("mcp_")))
  );
}

export function WorkTrace({
  steps,
  servers,
  thoughtDurations,
  streaming,
  startedAt,
  duration,
}: {
  steps: Step[];
  servers?: ServerConfig[];
  thoughtDurations?: number[];
  streaming: boolean;
  startedAt?: number;
  duration?: number;
}) {
  const [now, setNow] = useState<number>();
  useEffect(() => {
    if (!streaming || startedAt === undefined) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [streaming, startedAt]);
  const elapsed =
    streaming && now !== undefined && startedAt !== undefined
      ? now - startedAt
      : duration;
  let thoughtIndex = 0;
  const timedThoughts =
    thoughtDurations?.length ===
    steps.filter((step) => step.type === "thinking").length
      ? thoughtDurations
      : undefined;
  return (
    <Trace>
      <TraceCollapsible>
        <TraceCollapsibleTrigger>
          <TraceLine status={streaming ? "running" : undefined}>
            <TraceIcon>
              {streaming ? (
                <LoaderCircleIcon className="motion-safe:animate-spin" />
              ) : (
                <CircleCheckIcon />
              )}
            </TraceIcon>
            <TraceTitle className="font-medium text-foreground">
              {streaming ? "Working" : "Worked"}{" "}
              <span className="font-normal text-muted-foreground">
                {elapsed !== undefined
                  ? `for ${formatDuration(elapsed)}`
                  : `${steps.length} ${steps.length === 1 ? "step" : "steps"}`}
              </span>
            </TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent className="space-y-3 py-1">
          {steps.map((part, index) => {
            if (part.type === "thinking") {
              const time = timedThoughts?.[thoughtIndex++];
              return (
                <TraceStep
                  key={index}
                  icon={<BrainIcon />}
                  title={
                    <>
                      {streaming && index === steps.length - 1
                        ? "Thinking"
                        : "Thought"}
                      {time !== undefined && (
                        <span className="text-muted-foreground">
                          {" "}
                          for {formatDuration(time)}
                        </span>
                      )}
                    </>
                  }
                  className="whitespace-pre-wrap text-sm"
                >
                  {part.content}
                </TraceStep>
              );
            }
            if (part.name === searchToolName)
              return (
                <WebSearchTrace
                  key={part.id}
                  part={part}
                  streaming={streaming}
                />
              );
            if (part.name === directPageToolName)
              return (
                <DirectPageTrace
                  key={part.id}
                  part={part}
                  streaming={streaming}
                />
              );
            return (
              <McpCallTrace
                key={part.id}
                part={part}
                streaming={streaming}
                servers={servers}
              />
            );
          })}
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  );
}
