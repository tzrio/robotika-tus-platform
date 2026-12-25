"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form-controls";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Skeleton } from "@/components/ui/feedback";
import { cn } from "@/lib/utils";

export interface Column<T> {
  key: string;
  header: string;
  /** Raw value used for sorting and (if no `searchText`) searching. */
  accessor?: (row: T) => string | number;
  cell?: (row: T) => React.ReactNode;
  sortable?: boolean;
  className?: string;
  /** Right-align numeric columns. */
  numeric?: boolean;
}

interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  getRowId: (row: T) => string;
  /** Text searched by the search box. Defaults to joining all accessor values. */
  searchText?: (row: T) => string;
  searchPlaceholder?: string;
  /** Extra filter controls rendered next to the search box. */
  filters?: React.ReactNode;
  rowActions?: (row: T) => React.ReactNode;
  onRowClick?: (row: T) => void;
  pageSize?: number;
  loading?: boolean;
  error?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  /** Hide search box for small embedded tables. */
  hideToolbar?: boolean;
  caption: string;
}

type SortState = { key: string; dir: "asc" | "desc" } | null;

export function DataTable<T>({
  data,
  columns,
  getRowId,
  searchText,
  searchPlaceholder = "Search…",
  filters,
  rowActions,
  onRowClick,
  pageSize = 8,
  loading,
  error,
  emptyTitle = "No records found",
  emptyDescription = "Try changing the search or filters.",
  hideToolbar,
  caption,
}: DataTableProps<T>) {
  const [query, setQuery] = React.useState("");
  const [sort, setSort] = React.useState<SortState>(null);
  const [page, setPage] = React.useState(0);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data;
    return data.filter((row) => {
      const text = searchText ? searchText(row) : columns.map((c) => String(c.accessor?.(row) ?? "")).join(" ");
      return text.toLowerCase().includes(q);
    });
  }, [data, query, searchText, columns]);

  const sorted = React.useMemo(() => {
    if (!sort) return filtered;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.accessor) return filtered;
    const get = col.accessor;
    return [...filtered].sort((a, b) => {
      const av = get(a);
      const bv = get(b);
      const cmp =
        typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv), "id");
      return sort.dir === "asc" ? cmp : -cmp;
    });
  }, [filtered, sort, columns]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = sorted.slice(safePage * pageSize, safePage * pageSize + pageSize);

  function toggleSort(key: string) {
    setPage(0);
    setSort((prev) => {
      if (prev?.key !== key) return { key, dir: "asc" };
      if (prev.dir === "asc") return { key, dir: "desc" };
      return null;
    });
  }

  const showEmpty = !loading && !error && sorted.length === 0;

  return (
    <div className="space-y-3">
      {!hideToolbar && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative sm:max-w-xs sm:flex-1">
            <Search
              aria-hidden
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
            />
            <Input
              type="search"
              aria-label={`Search ${caption}`}
              placeholder={searchPlaceholder}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
              className="pl-9"
            />
          </div>
          {filters}
        </div>
      )}

      {error ? (
        <ErrorState description={error} compact />
      ) : showEmpty ? (
        <EmptyState title={emptyTitle} description={emptyDescription} compact />
      ) : (
        <>
          {/* Desktop / tablet table */}
          <div className="hidden overflow-hidden rounded-lg border border-line bg-surface md:block">
            <Table>
              <caption className="sr-only">{caption}</caption>
              <THead>
                <TR className="hover:bg-transparent">
                  {columns.map((col) => {
                    const active = sort?.key === col.key;
                    return (
                      <TH
                        key={col.key}
                        scope="col"
                        aria-sort={active ? (sort?.dir === "asc" ? "ascending" : "descending") : undefined}
                        className={cn(col.numeric && "text-right", col.className)}
                      >
                        {col.sortable && col.accessor ? (
                          <button
                            type="button"
                            onClick={() => toggleSort(col.key)}
                            className="inline-flex items-center gap-1 uppercase hover:text-ink"
                          >
                            {col.header}
                            {active ? (
                              sort?.dir === "asc" ? (
                                <ArrowUp className="size-3" />
                              ) : (
                                <ArrowDown className="size-3" />
                              )
                            ) : (
                              <ArrowUpDown className="size-3 opacity-50" />
                            )}
                          </button>
                        ) : (
                          col.header
                        )}
                      </TH>
                    );
                  })}
                  {rowActions && (
                    <TH className="w-12">
                      <span className="sr-only">Actions</span>
                    </TH>
                  )}
                </TR>
              </THead>
              <TBody>
                {loading
                  ? Array.from({ length: 5 }).map((_, i) => (
                      <TR key={i}>
                        {columns.map((c) => (
                          <TD key={c.key}>
                            <Skeleton className="h-4 w-3/4" />
                          </TD>
                        ))}
                        {rowActions && <TD />}
                      </TR>
                    ))
                  : pageRows.map((row) => (
                      <TR
                        key={getRowId(row)}
                        className={cn(onRowClick && "cursor-pointer")}
                        onClick={onRowClick ? () => onRowClick(row) : undefined}
                      >
                        {columns.map((col) => (
                          <TD key={col.key} className={cn(col.numeric && "tabular text-right", col.className)}>
                            {col.cell ? col.cell(row) : String(col.accessor?.(row) ?? "")}
                          </TD>
                        ))}
                        {rowActions && (
                          <TD className="text-right" onClick={(e) => e.stopPropagation()}>
                            {rowActions(row)}
                          </TD>
                        )}
                      </TR>
                    ))}
              </TBody>
            </Table>
          </div>

          {/* Mobile record cards */}
          <ul className="space-y-2 md:hidden" aria-label={caption}>
            {loading
              ? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)
              : pageRows.map((row) => (
                  <li
                    key={getRowId(row)}
                    className="rounded-lg border border-line bg-surface p-3"
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 text-sm font-semibold">
                        {columns[0].cell ? columns[0].cell(row) : String(columns[0].accessor?.(row) ?? "")}
                      </div>
                      {rowActions && <div onClick={(e) => e.stopPropagation()}>{rowActions(row)}</div>}
                    </div>
                    <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                      {columns.slice(1).map((col) => (
                        <div key={col.key} className="min-w-0">
                          <dt className="label-mono text-muted">{col.header}</dt>
                          <dd className="mt-0.5 truncate">
                            {col.cell ? col.cell(row) : String(col.accessor?.(row) ?? "")}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </li>
                ))}
          </ul>

          {!loading && sorted.length > pageSize && (
            <div className="flex items-center justify-between gap-3 text-xs text-muted">
              <p aria-live="polite">
                Showing {safePage * pageSize + 1}–{Math.min(sorted.length, (safePage + 1) * pageSize)} of{" "}
                {sorted.length}
              </p>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon-sm"
                  aria-label="Previous page"
                  disabled={safePage === 0}
                  onClick={() => setPage(safePage - 1)}
                >
                  <ChevronLeft />
                </Button>
                <span className="tabular px-2">
                  {safePage + 1} / {pageCount}
                </span>
                <Button
                  variant="outline"
                  size="icon-sm"
                  aria-label="Next page"
                  disabled={safePage >= pageCount - 1}
                  onClick={() => setPage(safePage + 1)}
                >
                  <ChevronRight />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
