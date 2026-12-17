import Link from "next/link";
import { ArrowLeft, CheckCircle2, Layers } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";

export function ModulePlaceholder({
  title,
  phase,
  description,
  capabilities = [],
  collections = [],
}: {
  title: string;
  phase: string;
  description: string;
  capabilities?: string[];
  collections?: string[];
}) {
  return (
    <div>
      <PageHeader
        eyebrow={`${phase} Delivery Module`}
        title={title}
        description={description}
        actions={
          <Link
            href="/overview"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Overview
          </Link>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-5 shadow-2xs lg:col-span-2">
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-[var(--tcu-navy)] px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-[var(--tcu-lime)]">
              {phase}
            </span>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Planned Operational Capabilities
            </h2>
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
            Authentication, RBAC permissions, Zod validation contracts, and Firestore security rules
            are ready for this module.
          </p>

          {capabilities.length > 0 ? (
            <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {capabilities.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
                >
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--tcu-blue)]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-5 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
            <Layers className="h-3.5 w-3.5" />
            Firestore Collections
          </div>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            NoSQL collections scoped under <code className="font-mono">organizations/tcu</code>:
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {(collections.length > 0 ? collections : ["organizations/tcu"]).map((col) => (
              <span
                key={col}
                className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 font-mono text-[11px] font-medium text-[var(--text-primary)]"
              >
                {col}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
