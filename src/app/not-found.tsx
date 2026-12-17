import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg-canvas)] px-4 text-center">
      <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-8">
        <div className="text-xs font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
          404 · Not Found
        </div>
        <h1 className="mt-2 text-lg font-semibold text-[var(--text-primary)]">
          Page not found
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          The requested page does not exist or has moved.
        </p>
        <Link
          href="/overview"
          className="mt-5 inline-flex rounded-lg bg-[var(--tcu-navy)] px-4 py-2 text-sm font-medium text-white hover:bg-[#08224d]"
        >
          Back to Overview
        </Link>
      </div>
    </div>
  );
}
