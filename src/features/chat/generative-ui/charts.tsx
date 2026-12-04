import { defineComponent } from "@openuidev/react-lang";
import { useId } from "react";
import { z } from "zod";

const chartColors = [
  "oklch(0.61 0.21 285)",
  "oklch(0.60 0.14 190)",
  "oklch(0.66 0.16 60)",
  "oklch(0.63 0.19 345)",
];
const bounds = { left: 72, right: 608, top: 18, bottom: 226 };
const number = new Intl.NumberFormat("en", { maximumFractionDigits: 6 });
const axisNumber = new Intl.NumberFormat("en", { notation: "compact" });

function scale(
  value: number,
  min: number,
  max: number,
  start: number,
  end: number,
) {
  // Normalize before subtracting so even large finite values stay finite.
  const magnitude = Math.max(Math.abs(min), Math.abs(max), 1);
  const span = max / magnitude - min / magnitude;
  const ratio = span ? (value / magnitude - min / magnitude) / span : 0.5;
  return start + (end - start) * ratio;
}

export const Chart = defineComponent({
  name: "Chart",
  description:
    "Interactive plot. Use line or area for trends, scatter for relationships, and stacked for nonnegative breakdowns. Supply one value per label in every series. Scatter also needs one numeric x value per label, as the last argument.",
  props: z.object({
    title: z.string(),
    kind: z.enum(["line", "area", "scatter", "stacked"]),
    unit: z.string(),
    labels: z.array(z.string()).min(1).max(30),
    series: z
      .array(
        z.object({
          label: z.string(),
          values: z.array(z.number()).max(30),
        }),
      )
      .min(1)
      .max(chartColors.length),
    xValues: z.array(z.number()).max(30).optional(),
  }),
  component: ({ props: { title, kind, unit, labels, series, xValues } }) => {
    const id = useId();
    const stacked = kind === "stacked";
    const scatter = kind === "scatter";
    const positions = scatter
      ? (xValues ?? [])
      : labels.map((_, index) => index);
    const totals = labels.map(() => 0);
    const points = series.map(({ label, values }, seriesIndex) => ({
      label,
      color: chartColors[seriesIndex],
      points: labels.flatMap((category, index) => {
        const value = values.at(index);
        const x = positions.at(index);
        if (value === undefined || x === undefined || (stacked && value < 0))
          return [];
        const base = stacked ? totals[index] : 0;
        const top = base + value;
        if (!Number.isFinite(top)) return [];
        if (stacked) totals[index] = top;
        return [{ category, index, x, value, base, top }];
      }),
    }));
    const values = points.flatMap((item) => item.points.map(({ top }) => top));
    if (!values.length) return null;

    const pad = stacked ? (bounds.right - bounds.left) / labels.length / 2 : 0;
    const minX = Math.min(...positions);
    const maxX = Math.max(...positions);
    const minY = Math.min(0, ...values);
    const maxY = Math.max(0, ...values);
    const x = (value: number) =>
      scale(value, minX, maxX, bounds.left + pad, bounds.right - pad);
    const y = (value: number) =>
      maxY === minY
        ? bounds.bottom
        : scale(value, minY, maxY, bounds.bottom, bounds.top);
    const tickIndexes = labels
      .map((_, index) => index)
      .filter(
        (index) =>
          index % Math.ceil(labels.length / 5) === 0 ||
          index === labels.length - 1,
      );
    const yTicks =
      minY === maxY
        ? [0]
        : [0, 0.25, 0.5, 0.75, 1].map(
            (ratio) => minY * (1 - ratio) + maxY * ratio,
          );
    const labelWithUnit = (value: number) =>
      [number.format(value), unit].filter(Boolean).join(" ");

    return (
      <figure
        aria-labelledby={id}
        className="min-w-0 rounded-lg border bg-background p-3"
      >
        <figcaption id={id} className="text-sm font-medium">
          {title}
          {unit && (
            <span className="ml-2 font-normal text-muted-foreground">
              ({unit})
            </span>
          )}
        </figcaption>
        <ul className="my-2 flex flex-wrap gap-x-4 gap-y-1 text-xs" role="list">
          {points.map(({ label, color }, index) => (
            <li key={index} className="flex items-center gap-1.5">
              <span
                className="size-2.5 rounded-full"
                style={{ backgroundColor: color }}
                aria-hidden="true"
              />
              {label}
            </li>
          ))}
        </ul>
        <svg
          viewBox="0 0 640 260"
          className="block w-full overflow-visible"
          role="group"
          aria-label={title}
        >
          {yTicks.map((value, index) => (
            <g key={index} aria-hidden="true">
              <line
                x1={bounds.left}
                x2={bounds.right}
                y1={y(value)}
                y2={y(value)}
                className="stroke-border"
              />
              <text
                x={bounds.left - 8}
                y={y(value)}
                dominantBaseline="middle"
                textAnchor="end"
                className="fill-muted-foreground text-xs"
              >
                {axisNumber.format(value)}
              </text>
            </g>
          ))}
          {(scatter
            ? (minX === maxX ? [minX] : [minX, minX / 2 + maxX / 2, maxX]).map(
                (value) => ({ value, label: axisNumber.format(value) }),
              )
            : tickIndexes.map((index) => ({
                value: index,
                label: labels[index],
              }))
          ).map(({ value, label }, index) => (
            <text
              key={index}
              x={x(value)}
              y={bounds.bottom + 18}
              textAnchor="middle"
              className="fill-muted-foreground text-xs"
              aria-hidden="true"
            >
              {label.length > 14 ? label.slice(0, 13) + "…" : label}
            </text>
          ))}
          {points.map(({ color, points: items }, index) => {
            const coordinates = items
              .map(({ x: at, top }) => `${x(at)},${y(top)}`)
              .join(" ");
            return (
              <g key={index} aria-hidden="true">
                {kind === "area" && items.length > 1 && (
                  <polygon
                    points={`${x(items[0].x)},${y(0)} ${coordinates} ${x(items[items.length - 1].x)},${y(0)}`}
                    fill={color}
                    opacity="0.18"
                  />
                )}
                {(kind === "line" || kind === "area") && (
                  <polyline
                    points={coordinates}
                    fill="none"
                    stroke={color}
                    strokeWidth="2"
                  />
                )}
              </g>
            );
          })}
          {points.flatMap(({ label, color, points: items }, seriesIndex) =>
            items.map(({ category, index, x: at, base, top, value }) => {
              const cx = x(at);
              const cy = y(top);
              const description = `${label}, ${category}${scatter ? ` (x ${number.format(at)})` : ""}: ${labelWithUnit(value)}`;
              const width = Math.min(36, pad * 1.4);
              return (
                <g
                  key={`${seriesIndex}-${index}`}
                  className="group/point outline-none"
                  tabIndex={0}
                  role="img"
                  aria-label={description}
                >
                  <title>{description}</title>
                  {stacked ? (
                    <rect
                      x={cx - width / 2}
                      y={cy}
                      width={width}
                      height={Math.max(2, y(base) - cy)}
                      rx="2"
                      fill={color}
                      className="group-focus/point:stroke-foreground"
                    />
                  ) : (
                    <>
                      <circle cx={cx} cy={cy} r="9" fill="transparent" />
                      <circle
                        cx={cx}
                        cy={cy}
                        r="4"
                        fill={color}
                        className="group-hover/point:r-[6px] group-focus/point:r-[6px] group-focus/point:stroke-foreground"
                      />
                    </>
                  )}
                  <g
                    className="invisible pointer-events-none group-focus/point:visible"
                    aria-hidden="true"
                  >
                    <text
                      x={Math.max(
                        bounds.left + 15,
                        Math.min(cx, bounds.right - 15),
                      )}
                      y={Math.max(12, cy - 10)}
                      textAnchor="middle"
                      paintOrder="stroke"
                      strokeWidth="5"
                      strokeLinejoin="round"
                      className="stroke-background fill-foreground text-xs font-medium"
                    >
                      {scatter
                        ? `(${number.format(at)}, ${labelWithUnit(value)})`
                        : labelWithUnit(value)}
                    </text>
                  </g>
                </g>
              );
            }),
          )}
        </svg>
      </figure>
    );
  },
});
