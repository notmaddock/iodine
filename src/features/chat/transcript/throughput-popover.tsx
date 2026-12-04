import { Button } from "#/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "#/components/ui/popover";
import type { ChatThroughput } from "#/features/chat/chat-throughput";
import { GaugeIcon } from "lucide-react";

const numberFormat = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 1,
});

function formatRate(rate: number | undefined, estimated = false) {
  return rate === undefined
    ? "—"
    : `${estimated ? "~" : ""}${numberFormat.format(rate)} tok/s`;
}

function formatTime(ms: number | undefined) {
  if (ms === undefined) return "—";
  return ms < 1000
    ? `${numberFormat.format(Math.round(ms))} ms`
    : `${numberFormat.format(ms / 1000)} s`;
}

function formatTokens(tokens: number | undefined, estimated = false) {
  return tokens === undefined
    ? "—"
    : `${estimated ? "~" : ""}${numberFormat.format(tokens)}`;
}

export function ThroughputPopover({
  throughput,
}: {
  throughput: ChatThroughput;
}) {
  const {
    inputTokens,
    outputTokens,
    thinkingTokens,
    estimatedThinkingTokens,
    ttft,
    replyLatency,
    wallTime,
    reply,
    thinking,
    overall,
  } = throughput;
  const rate = formatRate(reply ?? overall);
  const metrics = [
    ["Input tokens", formatTokens(inputTokens)],
    ["Thinking tokens", formatTokens(thinkingTokens, estimatedThinkingTokens)],
    ["Output tokens", formatTokens(outputTokens)],
    ["TTFT", formatTime(ttft)],
    ...(replyLatency !== undefined && replyLatency !== ttft
      ? [["Time to reply", formatTime(replyLatency)]]
      : []),
    ["TPS", formatRate(reply ?? overall, reply !== undefined)],
    ...(thinking !== undefined
      ? [["Thinking TPS", formatRate(thinking, true)]]
      : []),
    ...(reply !== undefined && overall !== undefined
      ? [["Overall TPS", formatRate(overall)]]
      : []),
    ["Wall time", formatTime(wallTime)],
  ];

  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        render={
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="gap-1.5 rounded-md px-2 text-xs tabular-nums"
            aria-label={`Inference metrics, ${rate === "—" ? "throughput unavailable" : rate}`}
          />
        }
      >
        <GaugeIcon aria-hidden="true" className="size-3.5" />
        {rate}
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        sideOffset={6}
        className="gap-3 rounded-2xl"
      >
        <PopoverTitle className="text-sm">Inference metrics</PopoverTitle>
        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-xs tabular-nums">
          {metrics.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-right">{value}</dd>
            </div>
          ))}
        </dl>
      </PopoverContent>
    </Popover>
  );
}
