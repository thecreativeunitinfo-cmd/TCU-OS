"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  DEFAULT_TABLE_PAGE_SIZE,
  nextVisibleCount,
  sliceVisibleRows,
} from "@/lib/utils/pagination";

export interface ColumnDef<T> {
  key: string;
  header: string;
  align?: "left" | "right";
  render: (row: T) => ReactNode;
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  emptyTitle = "No records found",
  emptyDescription = "Adjust filters or create a new record to get started.",
  emptyAction,
  pageSize = DEFAULT_TABLE_PAGE_SIZE,
}: {
  rows: T[];
  columns: ColumnDef<T>[];
  rowKey: (row: T) => string;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  pageSize?: number;
}) {
  const initialSize = pageSize > 0 ? pageSize : rows.length;
  const [visibleCount, setVisibleCount] = useState<number>(initialSize);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const { visibleRows, remainingCount, effectiveVisibleCount } = sliceVisibleRows(
    rows,
    pageSize > 0 ? visibleCount : rows.length,
  );

  useEffect(() => {
    if (remainingCount <= 0 || pageSize <= 0) return;
    const target = sentinelRef.current;
    if (!target || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((prev) => nextVisibleCount(prev, pageSize, rows.length));
        }
      },
      { rootMargin: "160px" },
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [remainingCount, pageSize, rows.length]);

  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-white px-6 py-12 text-center">
        <p className="text-sm font-semibold text-[var(--text-primary)]">
          {emptyTitle}
        </p>
        <p className="mx-auto mt-1 max-w-md text-xs text-[var(--text-muted)]">
          {emptyDescription}
        </p>
        {emptyAction ? <div className="mt-4">{emptyAction}</div> : null}
      </div>
    );
  }

  return (
    <div className="min-w-0 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white shadow-2xs">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm text-[var(--text-primary)]">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`whitespace-nowrap px-4 py-3 ${col.align === "right" ? "text-right" : "text-left"}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {visibleRows.map((row) => (
              <tr key={rowKey(row)} className="transition-colors hover:bg-slate-50/90">
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`px-4 py-3 align-middle ${col.align === "right" ? "text-right" : "text-left"}`}
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {remainingCount > 0 ? (
        <div
          ref={sentinelRef}
          className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-xs text-[var(--text-muted)]"
        >
          <span className="font-medium tabular-nums">
            Showing {effectiveVisibleCount} of {rows.length} rows
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setVisibleCount((prev) => nextVisibleCount(prev, pageSize, rows.length))
              }
              className="rounded-md border border-[var(--tcu-navy)] bg-white px-2.5 py-1 text-[11px] font-semibold text-[var(--tcu-navy)] hover:bg-[var(--bg-subtle)]"
            >
              Load {Math.min(pageSize, remainingCount)} more
            </button>
            <button
              type="button"
              onClick={() => setVisibleCount(rows.length)}
              className="rounded-md px-2 py-1 text-[11px] font-semibold text-[var(--tcu-blue)] hover:underline"
            >
              Show all
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
