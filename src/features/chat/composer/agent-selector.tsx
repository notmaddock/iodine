import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { InputGroupButton } from "#/components/ui/input-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "#/components/ui/tooltip";
import { agents } from "../agents";
import type { AgentId } from "../agents";
import { Bot } from "lucide-react";

export type AgentSelection = {
  agent: AgentId | undefined;
  onAgentChange: (id: AgentId) => void;
};

export function AgentSelector({
  agent,
  onAgentChange,
  isEmpty,
}: AgentSelection & { isEmpty: boolean }) {
  const selected = agents.find(({ id }) => id === agent);
  if (selected) {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <span className="mr-auto inline-flex h-8 min-w-0 items-center gap-1.5 pl-2 text-sm text-muted-foreground" />
          }
        >
          <Bot className="size-4 shrink-0" />
          <span className="truncate">{selected.name}</span>
        </TooltipTrigger>
        <TooltipContent>Start a new chat to change agents</TooltipContent>
      </Tooltip>
    );
  }
  if (!isEmpty) return <span className="mr-auto" />;
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={
                <InputGroupButton
                  size="icon-sm"
                  className="mr-auto rounded-full text-muted-foreground"
                  aria-label="Agents"
                >
                  <Bot />
                </InputGroupButton>
              }
            />
          }
        />
        <TooltipContent>Agents</TooltipContent>
      </Tooltip>
      <DropdownMenuContent
        side="bottom"
        align="start"
        sideOffset={12}
        className="w-72 max-w-[calc(100vw-2rem)] p-1.5"
      >
        {agents.map(({ id, name, description }) => (
          <DropdownMenuItem
            key={id}
            onClick={() => onAgentChange(id)}
            className="py-2"
          >
            <span className="flex flex-col gap-0.5">
              <span className="font-medium">{name}</span>
              <span className="text-xs text-muted-foreground">
                {description}
              </span>
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
