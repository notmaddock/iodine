import { Badge } from "#/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { Slider as SliderControl } from "#/components/ui/slider";
import {
  defineComponent,
  reactive,
  useIsStreaming,
  useStateField,
} from "@openuidev/react-lang";
import { z } from "zod";

export const Slider = defineComponent({
  name: "Slider",
  description:
    "Numeric what-if control. Declare a $variable with a numeric default and pass it as value. Use that variable in metric or chart expressions.",
  props: z.object({
    label: z.string(),
    min: z.number(),
    max: z.number(),
    step: z.number().positive(),
    value: reactive(z.number()),
    unit: z.string().optional(),
  }),
  component: ({ props: { label, min, max, step, value, unit } }) => {
    const field = useStateField(label, value);
    const streaming = useIsStreaming();
    if (max <= min || !Number.isFinite(max - min)) return null;
    const current =
      typeof field.value === "number" && Number.isFinite(field.value)
        ? Math.max(min, Math.min(max, field.value))
        : min;
    const display = (amount: number) =>
      [amount.toLocaleString("en-US"), unit].filter(Boolean).join(" ");
    return (
      <div className="grid gap-2 rounded-lg border bg-background p-3 text-sm">
        <span className="flex justify-between gap-3 font-medium">
          <span>{label}</span>
          <span className="tabular-nums text-primary">{display(current)}</span>
        </span>
        <SliderControl
          min={min}
          max={max}
          step={step}
          value={[current]}
          disabled={streaming}
          thumbProps={{
            "aria-label": label,
            getAriaValueText: (_formatted, amount) => display(amount),
          }}
          className="py-1"
          onValueChange={(next) =>
            field.setValue(typeof next === "number" ? next : next[0])
          }
        />
        <span
          className="flex justify-between gap-2 text-xs text-muted-foreground"
          aria-hidden="true"
        >
          <span>{display(min)}</span>
          <span>{display(max)}</span>
        </span>
      </div>
    );
  },
});

export const Timeline = defineComponent({
  name: "Timeline",
  description:
    "Chronological milestones with a display date, status, and expandable notes. Supply events in chronological order.",
  props: z.object({
    title: z.string(),
    events: z
      .array(
        z.object({
          date: z.string(),
          title: z.string(),
          status: z.string(),
          notes: z.string(),
        }),
      )
      .min(1)
      .max(16),
  }),
  component: ({ props: { title, events } }) => (
    <section
      aria-label={title}
      className="rounded-lg border bg-background p-3 text-sm"
    >
      <h4 className="font-medium">{title}</h4>
      <ol className="mt-3 ml-2 grid gap-3 border-l pl-4" role="list">
        {events.map((event, index) => (
          <li
            key={index}
            className="relative before:absolute before:top-1.5 before:-left-[1.24rem] before:size-2 before:rounded-full before:bg-primary"
          >
            <details>
              <summary className="cursor-pointer rounded font-medium focus-visible:outline-ring">
                {event.title}
              </summary>
              <p className="mt-2 whitespace-pre-wrap text-muted-foreground">
                {event.notes}
              </p>
            </details>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>{event.date}</span>
              <Badge variant="secondary">{event.status}</Badge>
            </div>
          </li>
        ))}
      </ol>
    </section>
  ),
});

export const DecisionCards = defineComponent({
  name: "DecisionCards",
  description:
    "Side-by-side comparison cards, each with a price, best-fit label, and trade-offs.",
  props: z.object({
    title: z.string(),
    options: z
      .array(
        z.object({
          title: z.string(),
          price: z.string(),
          bestFor: z.string(),
          pros: z.array(z.string()).max(6),
          cons: z.array(z.string()).max(6),
        }),
      )
      .min(2)
      .max(6),
  }),
  component: ({ props: { title, options } }) => (
    <section aria-label={title} className="grid gap-2 text-sm">
      <h4 className="font-medium">{title}</h4>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-2">
        {options.map((option, index) => (
          <Card key={index} size="sm" className="gap-3">
            <CardHeader>
              <CardTitle>
                <h5>{option.title}</h5>
              </CardTitle>
              <p className="text-lg font-semibold tabular-nums">
                {option.price}
              </p>
            </CardHeader>
            <CardContent className="grid gap-2">
              <p className="text-muted-foreground">
                <span className="font-medium text-foreground">Best for</span>{" "}
                {option.bestFor}
              </p>
              {option.pros.length > 0 && (
                <ul aria-label="Advantages" className="grid gap-1" role="list">
                  {option.pros.map((item, itemIndex) => (
                    <li key={itemIndex}>
                      <span aria-hidden="true" className="mr-1.5 text-primary">
                        +
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              )}
              {option.cons.length > 0 && (
                <ul
                  aria-label="Trade-offs"
                  className="grid gap-1 text-muted-foreground"
                  role="list"
                >
                  {option.cons.map((item, itemIndex) => (
                    <li key={itemIndex}>
                      <span aria-hidden="true" className="mr-1.5">
                        −
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  ),
});
