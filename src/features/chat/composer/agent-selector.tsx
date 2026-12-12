import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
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
  onAgentChange: (id: AgentId | undefined) => void;
};

export function AgentSelector({
  agent,
  onAgentChange,
  isEmpty,
}: AgentSelection & { isEmpty: boolean }) {
  const selected = agents.find(({ id }) => id === agent);
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={
                <InputGroupButton
                  size="icon-sm"
                  className="mr-auto rounded-full bg-muted text-foreground aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                  aria-label="Agents"
                  aria-pressed={!!selected}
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
        side={isEmpty ? "bottom" : "top"}
        align="start"
        sideOffset={12}
        className="w-72 max-w-[calc(100vw-2rem)] p-1.5"
      >
        <DropdownMenuRadioGroup
          value={agent ?? ""}
          onValueChange={(value) =>
            onAgentChange(agents.find(({ id }) => id === value)?.id)
          }
        >
          <DropdownMenuRadioItem closeOnClick value="">
            No agent
          </DropdownMenuRadioItem>
          {agents.map(({ id, name, description }) => (
            <DropdownMenuRadioItem
              closeOnClick
              key={id}
              value={id}
              className="py-2"
            >
              <span className="flex flex-col gap-0.5">
                <span className="font-medium">{name}</span>
                <span className="text-xs text-muted-foreground">
                  {description}
                </span>
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
