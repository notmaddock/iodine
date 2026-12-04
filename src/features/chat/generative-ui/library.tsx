import { Tabs, TabsContent, TabsList, TabsTrigger } from "#/components/ui/tabs";
import {
  createLibrary,
  defineComponent,
  useRenderNode,
} from "@openuidev/react-lang";
import { z } from "zod";
import { Chart } from "./charts";
import { DataTable } from "./data-table";
import { DecisionCards, Slider, Timeline } from "./interactive";

const Metric = defineComponent({
  name: "Metric",
  description: "Highlight a key figure. Include its unit in the value.",
  props: z.object({
    label: z.string(),
    value: z.union([z.string(), z.number()]),
    unit: z.string().optional(),
  }),
  component: ({ props: { label, value, unit } }) => (
    <dl className="rounded-lg border bg-background p-3">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-xl font-semibold tabular-nums">
        {typeof value === "number" ? value.toLocaleString("en-US") : value}
        {unit && ` ${unit}`}
      </dd>
    </dl>
  ),
});

const BarChart = defineComponent({
  name: "BarChart",
  description:
    "Compare nonnegative values with horizontal bars. Use a shared unit.",
  props: z.object({
    title: z.string(),
    unit: z.string(),
    series: z
      .array(z.object({ label: z.string(), value: z.number().nonnegative() }))
      .min(1)
      .max(16),
  }),
  component: ({ props: { title, unit, series } }) => {
    const maximum = Math.max(...series.map(({ value }) => value)) || 1;
    return (
      <figure className="grid gap-3 rounded-lg border bg-background p-3">
        <figcaption className="text-sm font-medium">{title}</figcaption>
        <ul className="grid gap-2 text-sm" role="list">
          {series.map(({ label, value }, index) => (
            <li key={index}>
              <div className="flex justify-between gap-3">
                <span>{label}</span>
                <span className="text-muted-foreground tabular-nums">
                  {value.toLocaleString("en-US")}
                  {unit && ` ${unit}`}
                </span>
              </div>
              <div
                aria-hidden="true"
                className="mt-1 h-2 rounded-full bg-muted"
              >
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${(value / maximum) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      </figure>
    );
  },
});

const Details = defineComponent({
  name: "Details",
  description: "Reveal optional context when the reader expands the section.",
  props: z.object({ title: z.string(), body: z.string() }),
  component: ({ props: { title, body } }) => (
    <details className="rounded-lg border bg-background p-3 text-sm">
      <summary className="cursor-pointer font-medium">{title}</summary>
      <p className="mt-2 whitespace-pre-wrap text-muted-foreground">{body}</p>
    </details>
  ),
});

const panels = [
  Metric,
  DataTable,
  BarChart,
  Chart,
  Details,
  Slider,
  Timeline,
  DecisionCards,
] as const;
const panel = z.union([
  Metric.ref,
  DataTable.ref,
  BarChart.ref,
  Chart.ref,
  Details.ref,
  Slider.ref,
  Timeline.ref,
  DecisionCards.ref,
]);

const DashboardTabs = defineComponent({
  name: "DashboardTabs",
  description:
    "Organize dashboard panels into named tabs. Each tab has a short label and an items array of component references.",
  props: z.object({
    tabs: z
      .array(
        z.object({
          label: z.string(),
          items: z.array(panel).min(1).max(12),
        }),
      )
      .min(2)
      .max(6),
  }),
  component: ({ props: { tabs } }) => {
    const render = useRenderNode();
    return (
      <Tabs defaultValue="0" className="min-w-0">
        <TabsList
          aria-label="Dashboard views"
          className="max-w-full justify-start overflow-x-auto overflow-y-hidden"
        >
          {tabs.map(({ label }, index) => (
            <TabsTrigger key={index} value={String(index)} className="shrink-0">
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        {tabs.map(({ items }, index) => (
          <TabsContent
            key={index}
            value={String(index)}
            className="min-w-0 space-y-3"
            keepMounted
          >
            {render(items)}
          </TabsContent>
        ))}
      </Tabs>
    );
  },
});

const Dashboard = defineComponent({
  name: "Dashboard",
  description: "Group charts, controls, tables, and related dashboard panels.",
  props: z.object({
    title: z.string(),
    items: z
      .array(z.union([panel, DashboardTabs.ref]))
      .min(1)
      .max(12),
  }),
  component: ({ props: { title, items } }) => {
    const render = useRenderNode();
    return (
      <section
        aria-label={title}
        className="grid min-w-0 gap-3 rounded-xl border bg-muted/30 p-4 break-words"
      >
        <h3 className="font-semibold">{title}</h3>
        {render(items)}
      </section>
    );
  },
});

function createDashboardLibrary() {
  return createLibrary({
    root: "Dashboard",
    components: [Dashboard, DashboardTabs, ...panels],
  });
}
let library: ReturnType<typeof createDashboardLibrary> | undefined;
export function getGenerativeUiLibrary() {
  return (library ??= createDashboardLibrary());
}
