import { Button } from "#/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "#/components/ui/popover";
import type { ChatThroughput } from "#/lib/chat-throughput";
import { CheckIcon, CopyIcon, GaugeIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

const numberFormat = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 1,
});

export function MessageActions({
  text,
  throughput,
}: {
  text: string;
  throughput?: ChatThroughput;
}) {
  const [copied, setCopied] = useState(false);
  const reset = useRef<ReturnType<typeof setTimeout>>(null);

  useEffect(
    () => () => {
      if (reset.current !== null) clearTimeout(reset.current);
    },
    [],
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (reset.current !== null) clearTimeout(reset.current);
      reset.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Couldn’t copy the response.");
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground">
      {text && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="rounded-md"
          aria-label={copied ? "Copied response" : "Copy response"}
          title={copied ? "Copied" : "Copy"}
          onClick={() => void copy()}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
        </Button>
      )}
      <span className="sr-only" role="status">
        {copied ? "Response copied" : ""}
      </span>
      {throughput && <ThroughputPopover throughput={throughput} />}
    </div>
  );
}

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

function ThroughputPopover({ throughput }: { throughput: ChatThroughput }) {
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
