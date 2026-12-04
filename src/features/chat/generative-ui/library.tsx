import {
  createLibrary,
  defineComponent,
  useRenderNode,
} from "@openuidev/react-lang";
import { z } from "zod";

const Metric = defineComponent({
  name: "Metric",
  description: "Highlight a key figure. Include its unit in the value.",
  props: z.object({ label: z.string(), value: z.string() }),
  component: ({ props: { label, value } }) => (
    <dl className="rounded-lg border bg-background p-3">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-xl font-semibold tabular-nums">{value}</dd>
    </dl>
  ),
});

const DataTable = defineComponent({
  name: "DataTable",
  description: "Compare data in a table, with one cell per column in each row.",
  props: z.object({
    title: z.string(),
    columns: z.array(z.string()).min(1).max(8),
    rows: z.array(z.array(z.string()).max(8)).max(30),
  }),
  component: ({ props: { title, columns, rows } }) => (
    <div className="overflow-x-auto rounded-lg border bg-background">
      <table className="w-full text-left text-sm">
        <caption className="px-3 py-2 text-left font-medium">{title}</caption>
        <thead className="bg-muted/50">
          <tr>
            {columns.map((column, index) => (
              <th key={index} scope="col" className="px-3 py-2 font-medium">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="border-t">
              {columns.map((_, column) => (
                <td key={column} className="px-3 py-2">
                  {row[column]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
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

const Dashboard = defineComponent({
  name: "Dashboard",
  description: "Group related metrics, charts, tables, and expandable details.",
  props: z.object({
    title: z.string(),
    items: z
      .array(z.union([Metric.ref, DataTable.ref, BarChart.ref, Details.ref]))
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

export const generativeUiLibrary = createLibrary({
  root: "Dashboard",
  components: [Dashboard, Metric, DataTable, BarChart, Details],
});
