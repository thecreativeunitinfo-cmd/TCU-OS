import { SlowNetworkHint } from "@/components/ui/TcuLoader";

export function KpiStripSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="h-24 rounded-xl border border-[var(--border-subtle)] bg-white p-4 shadow-2xs"
          style={{ animationDelay: `${i * 60}ms` }}
        >
          <div className="tcu-shimmer h-3 w-24 rounded" />
          <div className="tcu-shimmer mt-4 h-7 w-16 rounded" />
        </div>
      ))}
    </div>
  );
}

export function TableRowsSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white shadow-2xs">
      <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3">
        <div className="tcu-shimmer h-3 w-48 rounded" />
      </div>
      <div className="divide-y divide-[var(--border-subtle)]">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center justify-between gap-4 px-4 py-3.5">
            <div className="space-y-2">
              <div className="tcu-shimmer h-3.5 w-48 rounded" />
              <div className="tcu-shimmer-soft h-2.5 w-32 rounded" />
            </div>
            <div className="tcu-shimmer-soft h-6 w-20 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function WorkspaceListSkeleton({ kpis = 4 }: { kpis?: number }) {
  return (
    <div className="animate-tcu-in space-y-6" aria-busy="true" aria-label="Loading workspace">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="tcu-shimmer h-6 w-48 rounded" />
          <div className="tcu-shimmer-soft h-3.5 w-80 max-w-full rounded" />
        </div>
        <div className="tcu-shimmer h-9 w-32 rounded-lg" />
      </div>
      {kpis > 0 ? <KpiStripSkeleton count={kpis} /> : null}
      <div className="tcu-shimmer-soft h-14 rounded-xl border border-[var(--border-subtle)]" />
      <TableRowsSkeleton rows={6} />
      <SlowNetworkHint />
    </div>
  );
}

export function KanbanBoardSkeleton({ columns = 6 }: { columns?: number }) {
  return (
    <div className="animate-tcu-in space-y-6" aria-busy="true" aria-label="Loading board">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="tcu-shimmer h-6 w-44 rounded" />
          <div className="tcu-shimmer-soft h-3.5 w-72 rounded" />
        </div>
        <div className="tcu-shimmer h-9 w-28 rounded-lg" />
      </div>
      <KpiStripSkeleton count={4} />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: columns }).map((_, i) => (
          <div
            key={i}
            className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3"
          >
            <div className="tcu-shimmer h-4 w-28 rounded" />
            <div className="tcu-shimmer-soft h-20 rounded-lg border border-[var(--border-subtle)]" />
            <div className="tcu-shimmer-soft h-20 rounded-lg border border-[var(--border-subtle)]" />
          </div>
        ))}
      </div>
      <SlowNetworkHint />
    </div>
  );
}

export function DetailPageSkeleton() {
  return (
    <div className="animate-tcu-in space-y-6" aria-busy="true" aria-label="Loading details">
      <div className="tcu-shimmer h-4 w-28 rounded" />
      <div className="space-y-2">
        <div className="tcu-shimmer h-7 w-72 max-w-full rounded" />
        <div className="tcu-shimmer-soft h-3.5 w-52 rounded" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="tcu-shimmer-soft h-48 rounded-xl border border-[var(--border-subtle)]" />
          <div className="tcu-shimmer-soft h-64 rounded-xl border border-[var(--border-subtle)]" />
        </div>
        <div className="tcu-shimmer-soft h-72 rounded-xl border border-[var(--border-subtle)]" />
      </div>
      <SlowNetworkHint />
    </div>
  );
}

export function OverviewSkeleton() {
  return (
    <div className="animate-tcu-in space-y-6" aria-busy="true" aria-label="Loading overview">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="tcu-shimmer h-3 w-36 rounded" />
          <div className="tcu-shimmer h-7 w-48 rounded" />
        </div>
        <div className="tcu-shimmer h-9 w-36 rounded-lg" />
      </div>
      <KpiStripSkeleton count={4} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <TableRowsSkeleton rows={4} />
          <div className="grid gap-6 md:grid-cols-2">
            <div className="tcu-shimmer-soft h-48 rounded-xl border border-[var(--border-subtle)]" />
            <div className="tcu-shimmer-soft h-48 rounded-xl border border-[var(--border-subtle)]" />
          </div>
          <div className="tcu-shimmer-soft h-52 rounded-xl border border-[var(--border-subtle)]" />
        </div>
        <div className="space-y-6">
          <div className="tcu-shimmer-soft h-72 rounded-xl border border-[var(--border-subtle)]" />
          <div className="tcu-shimmer-soft h-64 rounded-xl border border-[var(--border-subtle)]" />
        </div>
      </div>
      <SlowNetworkHint />
    </div>
  );
}
