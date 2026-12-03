import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "#/components/ui/trace";
import { CircleCheckIcon, LoaderCircleIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

function formatDuration(ms: number) {
  const totalSeconds = Math.max(1, Math.round(ms / 1000));
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`;
}

export function Reasoning({
  text,
  running,
  startedAt,
}: {
  text: string;
  running: boolean;
  startedAt?: number;
}) {
  const [open, setOpen] = useState<boolean>();
  const [durationMs, setDurationMs] = useState<number>();
  const startRef = useRef<number | null>(null);
  const finishedRef = useRef(false);

  useEffect(() => {
    if (running) {
      startRef.current ??= startedAt ?? Date.now();
      return;
    }
    if (!finishedRef.current) {
      const start = startRef.current ?? startedAt;
      if (start !== undefined) {
        setDurationMs(Date.now() - start);
      }
      startRef.current = null;
      finishedRef.current = true;
    }
  }, [running, startedAt]);

  const title = running
    ? "Thinking"
    : durationMs !== undefined
      ? `Thought for ${formatDuration(durationMs)}`
      : "Thought";

  return (
    <Trace>
      <TraceCollapsible open={open ?? running} onOpenChange={setOpen}>
        <TraceCollapsibleTrigger>
          <TraceLine status={running ? "running" : undefined}>
            <TraceIcon>
              {running ? (
                <LoaderCircleIcon className="animate-spin" />
              ) : (
                <CircleCheckIcon />
              )}
            </TraceIcon>
            <TraceTitle>{title}</TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent className="text-sm whitespace-pre-wrap">
          {text}
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  );
}
