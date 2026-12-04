import { ThroughputPopover } from "#/features/chat/transcript/throughput-popover";
import { Button } from "#/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "#/components/ui/tooltip";
import type { ChatThroughput } from "#/features/chat/chat-throughput";
import type { VersionNavigation } from "#/features/chat/chat-turn-versions";
import {
  CheckIcon,
  ChevronLeft,
  ChevronRight,
  CopyIcon,
  Pencil,
  RotateCw,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { toast } from "sonner";

export function MessageActions({
  text,
  throughput,
  user,
  navigation,
  disabled,
  onEdit,
  onRegenerate,
}: {
  text: string;
  throughput?: ChatThroughput;
  user: boolean;
  navigation?: VersionNavigation;
  disabled: boolean;
  onEdit?: () => void;
  onRegenerate?: () => void;
}) {
  const item = user ? "message" : "response";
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
      toast.error(`Couldn’t copy the ${item}.`);
    }
  }

  return (
    <TooltipProvider delay={400}>
      <div
        className={`flex flex-wrap items-center gap-1 text-muted-foreground ${user ? "justify-end" : ""}`}
      >
        {text && (
          <MessageActionButton
            label={copied ? `Copied ${item}` : `Copy ${item}`}
            onClick={() => void copy()}
          >
            {copied ? <CheckIcon /> : <CopyIcon />}
          </MessageActionButton>
        )}
        <span className="sr-only" role="status">
          {copied ? `Copied ${item}` : ""}
        </span>
        {onEdit && (
          <MessageActionButton
            label="Edit message"
            onClick={onEdit}
            disabled={disabled}
          >
            <Pencil />
          </MessageActionButton>
        )}
        {onRegenerate && (
          <MessageActionButton
            label="Regenerate response"
            onClick={onRegenerate}
            disabled={disabled}
          >
            <RotateCw />
          </MessageActionButton>
        )}
        {navigation && navigation.count > 1 && navigation.index >= 0 && (
          <div className="flex items-center">
            <MessageActionButton
              label={`Previous ${item} version`}
              disabled={disabled || navigation.index === 0}
              onClick={() => navigation.select(navigation.index - 1)}
            >
              <ChevronLeft />
            </MessageActionButton>
            <span className="text-xs tabular-nums" role="status">
              {navigation.index + 1} / {navigation.count}
            </span>
            <MessageActionButton
              label={`Next ${item} version`}
              disabled={disabled || navigation.index === navigation.count - 1}
              onClick={() => navigation.select(navigation.index + 1)}
            >
              <ChevronRight />
            </MessageActionButton>
          </div>
        )}
        {throughput && <ThroughputPopover throughput={throughput} />}
      </div>
    </TooltipProvider>
  );
}

function MessageActionButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        disabled={disabled}
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="rounded-md"
            aria-label={label}
            disabled={disabled}
            onClick={onClick}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
