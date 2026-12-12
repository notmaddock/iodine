import { AnimatedHeight } from "#/features/chat/composer/animated-height";
import { Button } from "#/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "#/components/ui/popover";
import { Slider } from "#/components/ui/slider";
import { chatModels, effortLabels } from "#/features/chat/chat-models";
import type { ChatModel } from "#/features/chat/chat-models";
import { cn } from "#/lib/utils";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
} from "lucide-react";
import { useState } from "react";

type View = "slider" | "models";

const sortedModels = [...chatModels].sort((a, b) =>
  a.label.localeCompare(b.label),
);

export function ModelSelector({
  compact,
  model,
  effortIndex,
  onModelChange,
  onEffortChange,
}: {
  compact: boolean;
  model: ChatModel;
  effortIndex: number;
  onModelChange: (model: ChatModel) => void;
  onEffortChange: (index: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>("slider");
  const effort = model.efforts[effortIndex];
  const effortLabel = effortLabels[effort];
  const maxIndex = Math.max(1, model.efforts.length - 1);

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      onOpenChangeComplete={(nextOpen) => {
        if (!nextOpen) setView("slider");
      }}
    >
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="default"
            aria-label={`Model: ${model.label}, reasoning effort: ${effortLabel}`}
            className={cn(
              "min-w-0 shrink cursor-default rounded-full px-3.5 font-normal",
              compact && "@max-md:size-8 @max-md:shrink-0 @max-md:px-0",
            )}
          >
            {compact && <SlidersHorizontal className="@md:hidden" />}
            <span
              className={cn(
                "truncate font-medium text-foreground",
                compact && "@max-md:hidden",
              )}
            >
              {model.label}
            </span>
            <span
              className={cn(
                "shrink-0 text-muted-foreground max-sm:hidden",
                compact && "@max-md:hidden",
              )}
            >
              {effortLabel}
            </span>
          </Button>
        }
      />

      <PopoverContent
        side="bottom"
        align="end"
        sideOffset={8}
        className="w-72 gap-0 rounded-2xl p-0 duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none"
      >
        <AnimatedHeight>
          {view === "slider" ? (
            <div
              key="slider"
              className="flex min-w-0 flex-col gap-2.5 p-3 animate-in fade-in-0 slide-in-from-left-2 duration-200 motion-reduce:animate-none"
            >
              <Button
                type="button"
                variant="ghost"
                size="lg"
                onClick={() => setView("models")}
                className="group w-full min-w-0 cursor-default justify-center rounded-xl px-3 font-normal"
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate font-medium text-foreground">
                    {model.label}
                  </span>
                  <span className="shrink-0 text-muted-foreground">
                    {effortLabel}
                  </span>
                  <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/70 transition-transform duration-150 group-hover:translate-x-0.5" />
                </span>
              </Button>

              <Slider
                value={[effortIndex]}
                min={0}
                max={maxIndex}
                step={1}
                onValueChange={(value) => {
                  onEffortChange(typeof value === "number" ? value : value[0]);
                }}
                thumbProps={{
                  "aria-label": "Reasoning effort",
                  getAriaValueText: (_formatted, value) =>
                    effortLabels[model.efforts[value]],
                }}
                className={cn(
                  "cursor-default py-0.5 data-dragging:cursor-grabbing",
                  "**:data-[slot=slider-track]:rounded-full **:data-[slot=slider-track]:bg-muted/80 **:data-[slot=slider-track]:ring-1 **:data-[slot=slider-track]:ring-border/70 **:data-[slot=slider-track]:ring-inset **:data-[slot=slider-track]:data-horizontal:h-7",
                  "**:data-[slot=slider-range]:rounded-l-full **:data-[slot=slider-range]:transition-[width,background-color] **:data-[slot=slider-range]:duration-150 **:data-[slot=slider-range]:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:**:data-[slot=slider-range]:transition-none",
                  "**:data-[slot=slider-thumb]:size-8 **:data-[slot=slider-thumb]:cursor-default **:data-[slot=slider-thumb]:rounded-full **:data-[slot=slider-thumb]:transition-[inset-inline-start,transform,box-shadow] **:data-[slot=slider-thumb]:duration-150 **:data-[slot=slider-thumb]:ease-[cubic-bezier(0.22,1,0.36,1)] **:data-[slot=slider-thumb]:hover:scale-105 **:data-[slot=slider-thumb]:hover:ring-1 **:data-[slot=slider-thumb]:hover:ring-black/10 **:data-[slot=slider-thumb]:active:cursor-grabbing **:data-[slot=slider-thumb]:data-dragging:scale-105 **:data-[slot=slider-thumb]:data-dragging:cursor-grabbing motion-reduce:**:data-[slot=slider-thumb]:transition-none",
                )}
              >
                {model.efforts.map((stepEffort, index) => {
                  const fraction = index / maxIndex;
                  const isPassed = index < effortIndex;
                  return (
                    <span
                      key={stepEffort}
                      aria-hidden="true"
                      className={cn(
                        "pointer-events-none absolute top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-colors duration-150",
                        isPassed
                          ? "bg-primary-foreground/45"
                          : "bg-muted-foreground/45",
                      )}
                      style={{
                        left: `calc(1rem + (100% - 2rem) * ${fraction})`,
                      }}
                    />
                  );
                })}
              </Slider>
            </div>
          ) : (
            <div
              key="models"
              className="flex min-w-0 flex-col gap-0.5 p-1.5 animate-in fade-in-0 slide-in-from-right-2 duration-200 motion-reduce:animate-none"
            >
              <Button
                type="button"
                variant="ghost"
                size="lg"
                onClick={() => setView("slider")}
                className="group w-full cursor-default justify-start rounded-xl px-2.5 text-sm font-normal text-muted-foreground hover:text-foreground"
              >
                <ChevronLeft className="size-4 transition-transform duration-150 group-hover:-translate-x-0.5" />
                <span>Select model</span>
              </Button>
              <div
                role="listbox"
                aria-label="Models"
                className="flex max-h-60 flex-col gap-0.5 overflow-y-auto overscroll-contain"
              >
                {sortedModels.map((item) => {
                  const selected = item.id === model.id;
                  return (
                    <Button
                      key={item.id}
                      type="button"
                      variant="ghost"
                      size="lg"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        onModelChange(item);
                        setView("slider");
                      }}
                      className={cn(
                        "w-full shrink-0 cursor-default justify-between rounded-xl px-2.5 font-normal",
                        selected
                          ? "font-medium text-foreground"
                          : "text-foreground/90",
                      )}
                    >
                      <span className="truncate">{item.label}</span>
                      {selected && (
                        <Check className="size-4 shrink-0 text-primary" />
                      )}
                    </Button>
                  );
                })}
              </div>
            </div>
          )}
        </AnimatedHeight>
      </PopoverContent>
    </Popover>
  );
}
