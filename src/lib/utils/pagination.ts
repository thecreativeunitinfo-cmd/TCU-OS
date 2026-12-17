export const DEFAULT_TABLE_PAGE_SIZE = 25;

export function sliceVisibleRows<T>(
  rows: readonly T[],
  visibleCount: number,
): { visibleRows: T[]; remainingCount: number; effectiveVisibleCount: number } {
  const safeCount = Math.max(0, Math.floor(visibleCount));
  const effectiveVisibleCount = Math.min(safeCount, rows.length);
  return {
    visibleRows: rows.slice(0, effectiveVisibleCount),
    remainingCount: Math.max(0, rows.length - effectiveVisibleCount),
    effectiveVisibleCount,
  };
}

export function nextVisibleCount(current: number, pageSize: number, total: number): number {
  const step = Math.max(1, Math.floor(pageSize));
  return Math.min(total, Math.max(step, current + step));
}
