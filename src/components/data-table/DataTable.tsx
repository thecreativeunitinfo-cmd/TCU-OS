import type { ReactNode } from "react";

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
}: {
  rows: T[];
  columns: ColumnDef<T>[];
  rowKey: (row: T) => string;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-[var(--border-subtle)] bg-white px-6 py-10 text-center">
        <p className="text-sm font-medium text-[var(--text-primary)]">{emptyTitle}</p>
        <p className="mt-1 text-xs text-[var(--text-muted)]">{emptyDescription}</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-white">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
            {columns.map((col) => (
              <th
                key={col.key}
                className={`px-4 py-2.5 ${col.align === "right" ? "text-right" : "text-left"}`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border-subtle)]">
          {rows.map((row) => (
            <tr key={rowKey(row)} className="transition-colors hover:bg-slate-50/75">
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
  );
}
