import Link from "next/link";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import { canAccessRecord } from "@/server/permissions/rbac";
import type { BrandDoc } from "@/types/domain";

export default async function OverviewPage() {
  const ctx = await requireSession();

  let brandCount = 0;
  let activeBrandCount = 0;
  try {
    const snap = await orgCollection("brands", ctx.orgId).get();
    const brands = snap.docs
      .map((d) => d.data() as BrandDoc)
      .filter((b) => canAccessRecord(ctx.member, "brands", "read", b.id));
    brandCount = brands.length;
    activeBrandCount = brands.filter((b) => b.status === "ACTIVE").length;
  } catch {
    // Graceful fallback if Firestore is not yet seeded or running
  }

  const kpis = [
    { label: "Total Visible Brands", value: String(brandCount), href: "/brands" },
    { label: "Active Brands", value: String(activeBrandCount), href: "/brands" },
    { label: "Role", value: ctx.member.role.replaceAll("_", " "), href: "/team" },
    { label: "Organization", value: "The Creative Unit", href: "/settings" },
  ];

  return (
    <div>
      <PageHeader
        title="Agency Overview"
        description="Phase 1 Foundation — Firebase Authentication, RBAC, Audit Trail & Brand Directory Baseline"
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <Link
            key={kpi.label}
            href={kpi.href}
            className="rounded-xl border border-[var(--border-subtle)] bg-white p-4 transition-colors hover:border-[var(--border-strong)]"
          >
            <div className="text-xs font-medium text-[var(--text-muted)]">{kpi.label}</div>
            <div className="mt-2 text-lg font-semibold text-[var(--text-primary)] tabular-nums">
              {kpi.value}
            </div>
          </Link>
        ))}
      </div>

      <div className="mt-6 rounded-xl border border-[var(--border-subtle)] bg-white p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Phase 1 Readiness Status
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Core operational backbone ready for Phase 2–5 module implementation.
            </p>
          </div>
          <StatusBadge status="ACTIVE" />
        </div>
        <ul className="mt-4 grid gap-2 text-xs text-[var(--text-secondary)] sm:grid-cols-2">
          <li>• Invitation-only Firebase Auth + HTTP-only session cookies</li>
          <li>• 10-role RBAC matrix with brand-scoped permissions</li>
          <li>• Append-only Firestore auditEvents trail</li>
          <li>• BR01–BR10 placeholder seed & integer paise currency engine</li>
        </ul>
      </div>
    </div>
  );
}
