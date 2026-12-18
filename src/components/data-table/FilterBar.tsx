import type { ReactNode } from "react";
import { Search, X } from "lucide-react";

export function FilterBar({
  searchValue,
  onSearchChange,
  searchPlaceholder = "Search...",
  children,
  resultCount,
  onClear,
  hasActiveFilters,
}: {
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  children?: ReactNode;
  resultCount?: string;
  onClear?: () => void;
  hasActiveFilters?: boolean;
}) {
  return (
    <div className="mb-4 flex flex-col gap-3 rounded-xl border border-[var(--border-subtle)] bg-white p-3 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-1 flex-wrap items-center gap-2.5">
        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="search"
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-1.5 pr-3 pl-8 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--tcu-blue)] focus:bg-white focus:ring-2 focus:ring-[var(--tcu-blue)]/15 focus:outline-none"
          />
        </div>
        {children}
        {hasActiveFilters && onClear ? (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[var(--tcu-blue)] hover:bg-blue-50"
          >
            <X className="h-3 w-3" />
            Clear
          </button>
        ) : null}
      </div>
      {resultCount ? (
        <div className="text-xs font-medium text-[var(--text-muted)] tabular-nums">
          {resultCount}
        </div>
      ) : null}
    </div>
  );
}
