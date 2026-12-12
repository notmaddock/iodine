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
  const label = (
    <>
      <Bot className="size-4 shrink-0" />
      {selected && (
        <span className="truncate select-none">{selected.name}</span>
      )}
    </>
  );
  if (!isEmpty) {
    if (!selected) return <span className="mr-auto" />;
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <span className="mr-auto inline-flex h-8 min-w-0 items-center gap-1.5 pl-2 text-sm text-muted-foreground" />
          }
        >
          {label}
        </TooltipTrigger>
        <TooltipContent>Start a new chat to change agents</TooltipContent>
      </Tooltip>
    );
  }
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={
                <InputGroupButton
                  size={selected ? "sm" : "icon-sm"}
                  className={
                    selected
                      ? "mr-auto h-8 min-w-0 shrink gap-1.5 rounded-full text-muted-foreground has-[>svg]:pl-2 has-[>svg]:pr-0"
                      : "mr-auto rounded-full text-muted-foreground"
                  }
                  aria-description={selected?.name}
                  aria-label="Agents"
                >
                  {label}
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
        <DropdownMenuRadioGroup
          value={agent ?? ""}
          onValueChange={(value) =>
            onAgentChange(agents.find(({ id }) => id === value)?.id)
          }
        >
          <DropdownMenuRadioItem closeOnClick value="">
            Default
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
