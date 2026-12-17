export function KpiStripSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="h-24 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-white p-4 shadow-2xs"
        >
          <div className="h-3 w-24 rounded bg-slate-200" />
          <div className="mt-4 h-7 w-16 rounded bg-slate-200" />
        </div>
      ))}
    </div>
  );
}

export function TableRowsSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white shadow-2xs">
      <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3">
        <div className="h-3 w-48 animate-pulse rounded bg-slate-200" />
      </div>
      <div className="divide-y divide-[var(--border-subtle)]">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center justify-between gap-4 px-4 py-3.5">
            <div className="space-y-2">
              <div className="h-3.5 w-48 animate-pulse rounded bg-slate-200" />
              <div className="h-2.5 w-32 animate-pulse rounded bg-slate-100" />
            </div>
            <div className="h-6 w-20 animate-pulse rounded-full bg-slate-100" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function WorkspaceListSkeleton({ kpis = 4 }: { kpis?: number }) {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading workspace">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-6 w-48 animate-pulse rounded bg-slate-200" />
          <div className="h-3.5 w-80 max-w-full animate-pulse rounded bg-slate-100" />
        </div>
        <div className="h-9 w-32 animate-pulse rounded-lg bg-slate-200" />
      </div>
      {kpis > 0 ? <KpiStripSkeleton count={kpis} /> : null}
      <div className="h-14 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-white" />
      <TableRowsSkeleton rows={6} />
    </div>
  );
}

export function KanbanBoardSkeleton({ columns = 6 }: { columns?: number }) {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading board">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-6 w-44 animate-pulse rounded bg-slate-200" />
          <div className="h-3.5 w-72 animate-pulse rounded bg-slate-100" />
        </div>
        <div className="h-9 w-28 animate-pulse rounded-lg bg-slate-200" />
      </div>
      <KpiStripSkeleton count={4} />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: columns }).map((_, i) => (
          <div
            key={i}
            className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3"
          >
            <div className="h-4 w-28 animate-pulse rounded bg-slate-200" />
            <div className="h-20 animate-pulse rounded-lg bg-white" />
            <div className="h-20 animate-pulse rounded-lg bg-white" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function DetailPageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading details">
      <div className="h-4 w-28 animate-pulse rounded bg-slate-200" />
      <div className="space-y-2">
        <div className="h-7 w-72 max-w-full animate-pulse rounded bg-slate-200" />
        <div className="h-3.5 w-52 animate-pulse rounded bg-slate-100" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="h-48 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-white" />
          <div className="h-64 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-white" />
        </div>
        <div className="h-72 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-white" />
      </div>
    </div>
  );
}

export function OverviewSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading overview">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-3 w-36 animate-pulse rounded bg-slate-200" />
          <div className="h-7 w-32 animate-pulse rounded bg-slate-200" />
        </div>
        <div className="h-9 w-36 animate-pulse rounded-lg bg-slate-200" />
      </div>
      <KpiStripSkeleton count={4} />
      <KpiStripSkeleton count={3} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <TableRowsSkeleton rows={5} />
        </div>
        <div className="h-80 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-white" />
      </div>
    </div>
  );
}
