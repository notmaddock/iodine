import { ThroughputPopover } from "#/features/chat/transcript/throughput-popover";
import { Button } from "#/components/ui/button";
import type { ChatThroughput } from "#/features/chat/chat-throughput";
import { CheckIcon, CopyIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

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
