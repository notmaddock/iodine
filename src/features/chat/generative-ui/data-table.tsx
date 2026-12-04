import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "#/components/ui/table";
import { Input } from "#/components/ui/input";
import { defineComponent } from "@openuidev/react-lang";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { useState } from "react";
import { z } from "zod";

const compare = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

export const DataTable = defineComponent({
  name: "DataTable",
  description:
    "Searchable, sortable table. Supply one cell per column per row. Optionally name a column to add a dropdown filter for its values.",
  props: z.object({
    title: z.string(),
    columns: z.array(z.string()).min(1).max(8),
    rows: z.array(z.array(z.string()).max(8)).max(30),
    filterColumn: z.string().optional(),
  }),
  component: ({ props: { title, columns, rows, filterColumn } }) => {
    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState("");
    const [sort, setSort] = useState<{ column: number; descending: boolean }>();
    const filterIndex = filterColumn ? columns.indexOf(filterColumn) : -1;
    const options =
      filterIndex < 0
        ? []
        : Array.from(
            new Set(rows.map((row) => row[filterIndex]).filter(Boolean)),
          ).sort(compare.compare);
    const activeFilter = options.includes(filter) ? filter : "";
    const query = search.trim().toLowerCase();
    const visibleRows = rows
      .map((row, index) => ({ row, index }))
      .filter(
        ({ row }) =>
          (!activeFilter || row[filterIndex] === activeFilter) &&
          (!query || row.some((cell) => cell.toLowerCase().includes(query))),
      );
    if (sort) {
      visibleRows.sort(({ row: left }, { row: right }) => {
        const a = left[sort.column] ?? "";
        const b = right[sort.column] ?? "";
        const order =
          a.trim() &&
          b.trim() &&
          Number.isFinite(Number(a)) &&
          Number.isFinite(Number(b))
            ? Number(a) - Number(b)
            : compare.compare(a, b);
        return sort.descending ? -order : order;
      });
    }

    return (
      <section
        aria-label={title}
        className="grid min-w-0 gap-3 rounded-lg border bg-background p-3"
      >
        <h4 className="text-sm font-medium">{title}</h4>
        <div className="flex flex-wrap gap-2">
          <Input
            type="search"
            aria-label={`Search ${title}`}
            placeholder="Search rows"
            className="w-full sm:max-w-56"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {options.length > 0 && (
            <select
              aria-label={`Filter by ${filterColumn}`}
              className="h-8 max-w-full rounded-md border bg-background px-2 text-sm"
              value={activeFilter}
              onChange={(event) => setFilter(event.target.value)}
            >
              <option value="">All {filterColumn}</option>
              {options.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          )}
        </div>
        <div className="min-w-0 rounded-md border">
          <Table aria-label={title} className="w-full text-left text-sm">
            <TableHeader className="bg-muted/50">
              <TableRow>
                {columns.map((column, index) => {
                  const active = sort?.column === index;
                  const Icon = active
                    ? sort.descending
                      ? ArrowDown
                      : ArrowUp
                    : ChevronsUpDown;
                  return (
                    <TableHead
                      key={index}
                      scope="col"
                      aria-sort={
                        active
                          ? sort.descending
                            ? "descending"
                            : "ascending"
                          : undefined
                      }
                      className="px-3 py-1 font-medium"
                    >
                      <button
                        type="button"
                        className="inline-flex items-center gap-1.5 rounded px-1 py-1 text-left hover:text-primary focus-visible:outline-ring"
                        onClick={() =>
                          setSort({
                            column: index,
                            descending: active && !sort.descending,
                          })
                        }
                      >
                        {column}
                        <Icon className="size-3 shrink-0" aria-hidden="true" />
                      </button>
                    </TableHead>
                  );
                })}
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleRows.map(({ row, index }) => (
                <TableRow key={index} className="border-t">
                  {columns.map((_, column) => (
                    <TableCell key={column} className="px-3 py-2">
                      {row[column]}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
              {!visibleRows.length && (
                <TableRow>
                  <TableCell
                    colSpan={columns.length}
                    className="px-3 py-3 text-muted-foreground"
                  >
                    No matching rows.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        <p className="sr-only" role="status">
          {visibleRows.length} of {rows.length} rows
        </p>
      </section>
    );
  },
});
