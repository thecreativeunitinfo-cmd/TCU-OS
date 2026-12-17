import { Suspense } from "react";
import Link from "next/link";
import {
  Briefcase,
  Camera,
  CheckCircle2,
  CheckSquare,
  ClipboardCheck,
  Database,
  HardDrive,
  IndianRupee,
  ShieldCheck,
  Users,
} from "lucide-react";
import { CurrencyDisplay } from "@/components/domain/DisplayFormatters";
import { BrandAvatar, KpiCard } from "@/components/domain/KpiCard";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { PageHeader } from "@/components/layout/PageHeader";
import { KpiStripSkeleton, TableRowsSkeleton } from "@/components/ui/PageSkeletons";
import { formatMoneyFromPaise } from "@/lib/money/paise";
import { isAuthEnabled, isAuthTemporarilyDisabled } from "@/server/auth/auth-flag";
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import { canAccessRecord } from "@/server/permissions/rbac";
import { isR2Configured } from "@/server/storage/r2";
import type {
  ApprovalDoc,
  BrandDoc,
  MemberDoc,
  ProductionTaskDoc,
  ShootDoc,
} from "@/types/domain";

const ROADMAP = [
  { phase: "Phase 0", label: "Firebase, Cloudflare R2 & OpenNext Setup", status: "COMPLETED" },
  { phase: "Phase 1", label: "Auth, 10-Role RBAC, Audit Trail & Brand Shell", status: "COMPLETED" },
  { phase: "Phase 2", label: "Brand Overview, Content Pipeline & Deliverables", status: "COMPLETED" },
  { phase: "Phase 3", label: "Shoots, Tasks, Editing Queue & Approvals", status: "COMPLETED" },
  { phase: "Phase 4", label: "Publishing Calendar, Metrics & KPI Rollups", status: "PLANNED" },
  { phase: "Phase 5", label: "Invoices, Idempotent Payments & Expenses", status: "PLANNED" },
] as const;

type OverviewSession = Awaited<ReturnType<typeof requireSession>>;

async function OverviewLiveWorkspace({ ctx }: { ctx: OverviewSession }) {
  let brands: BrandDoc[] = [];
  let memberCount = 1;
  let upcomingShootsCount = 0;
  let overdueTasksCount = 0;
  let pendingApprovalsCount = 0;
  let firestoreReachable = false;

  try {
    const [brandSnap, memberSnap, shootSnap, taskSnap, approvalSnap] = await Promise.all([
      orgCollection("brands", ctx.orgId).orderBy("brandCode", "asc").get(),
      canAccessRecord(ctx.member, "users", "read")
        ? orgCollection("members", ctx.orgId).get()
        : Promise.resolve(null),
      canAccessRecord(ctx.member, "shoots", "read")
        ? orgCollection("shoots", ctx.orgId).get()
        : Promise.resolve(null),
      canAccessRecord(ctx.member, "tasks", "read")
        ? orgCollection("productionTasks", ctx.orgId).get()
        : Promise.resolve(null),
      canAccessRecord(ctx.member, "approvals", "read")
        ? orgCollection("approvals", ctx.orgId).get()
        : Promise.resolve(null),
    ]);
    firestoreReachable = true;
    brands = brandSnap.docs
      .map((d) => d.data() as BrandDoc)
      .filter((b) => canAccessRecord(ctx.member, "brands", "read", b.id));
    if (memberSnap && !memberSnap.empty) {
      memberCount = memberSnap.docs.map((d) => d.data() as MemberDoc).filter((m) => m.isActive).length;
    }

    const nowMs = Date.now();
    if (shootSnap) {
      upcomingShootsCount = shootSnap.docs
        .map((d) => d.data() as ShootDoc)
        .filter(
          (s) =>
            canAccessRecord(ctx.member, "shoots", "read", s.brandId) &&
            s.status !== "CANCELLED" &&
            s.status !== "COMPLETED" &&
            Date.parse(s.endsAt) >= nowMs,
        ).length;
    }
    if (taskSnap) {
      overdueTasksCount = taskSnap.docs
        .map((d) => d.data() as ProductionTaskDoc)
        .filter(
          (t) =>
            (t.assigneeId === ctx.uid || canAccessRecord(ctx.member, "tasks", "read", t.brandId)) &&
            t.status !== "COMPLETED" &&
            Boolean(t.dueAt) &&
            Date.parse(t.dueAt as string) < nowMs,
        ).length;
    }
    if (approvalSnap) {
      pendingApprovalsCount = approvalSnap.docs
        .map((d) => d.data() as ApprovalDoc)
        .filter(
          (a) =>
            canAccessRecord(ctx.member, "approvals", "read", a.brandId) &&
            a.status === "PENDING",
        ).length;
    }
  } catch (err) {
    if (!isAuthTemporarilyDisabled()) {
      console.warn("[Overview] Firestore read skipped:", err instanceof Error ? err.message : err);
    }
  }

  const activeBrands = brands.filter((b) => b.status === "ACTIVE").length;
  const totalRetainerPaise = brands.reduce((sum, b) => sum + (b.monthlyFeePaise || 0), 0);
  const canViewFinanceKpi = canAccessRecord(ctx.member, "invoices", "read");

  return (
    <>
      {/* KPI strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Visible Brands"
          value={String(brands.length)}
          hint={`${activeBrands} Active · ${brands.length - activeBrands} Onboarding/Paused`}
          href="/brands"
          accent="blue"
          icon={<Briefcase className="h-4 w-4" />}
        />
        <KpiCard
          label="Retainer Baseline"
          value={canViewFinanceKpi ? formatMoneyFromPaise(totalRetainerPaise, "INR") : "Restricted"}
          hint={
            canViewFinanceKpi
              ? "Monthly package fees (integer paise)"
              : "Requires Finance or Owner access"
          }
          href={canViewFinanceKpi ? "/brands" : "/overview"}
          accent="green"
          icon={<IndianRupee className="h-4 w-4" />}
        />
        <KpiCard
          label="Active Team"
          value={String(memberCount)}
          hint={`Role: ${ctx.member.role.replaceAll("_", " ")}`}
          href="/team"
          icon={<Users className="h-4 w-4" />}
        />
        <KpiCard
          label="Access Boundary"
          value={isAuthEnabled() ? "Enforced" : "Dev Bypass"}
          hint={isAuthEnabled() ? "Invitation-only Firebase Auth" : "Local ENABLE_AUTH=false"}
          href="/settings"
          icon={<ShieldCheck className="h-4 w-4" />}
        />
      </div>

      {/* Production Attention Strip (Phase 3) */}
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <KpiCard
          label="Upcoming Shoots"
          value={String(upcomingShootsCount)}
          hint="Scheduled & planned productions"
          href="/shoots"
          accent="blue"
          icon={<Camera className="h-4 w-4" />}
        />
        <KpiCard
          label="Overdue Tasks"
          value={String(overdueTasksCount)}
          hint="Open production items past due"
          href="/tasks"
          icon={<CheckSquare className="h-4 w-4" />}
        />
        <KpiCard
          label="Pending Approvals"
          value={String(pendingApprovalsCount)}
          hint="Internal & client review queues"
          href="/approvals"
          accent="green"
          icon={<ClipboardCheck className="h-4 w-4" />}
        />
      </div>

      {/* Main + Secondary Columns per DESIGN.md §4.1 */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Main Column (2/3) */}
        <div className="space-y-6 lg:col-span-2">
          <section className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white shadow-2xs">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Client Brand Portfolio
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Stable brand codes BR01–BR19 scoped to organization{" "}
                  <span className="font-mono">{ctx.orgId}</span>.
                </p>
              </div>
              <Link
                href="/brands"
                className="text-xs font-semibold text-[var(--tcu-blue)] hover:underline"
              >
                View all →
              </Link>
            </div>

            {brands.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  No brand records loaded yet
                </p>
                <p className="mx-auto mt-1 max-w-md text-xs text-[var(--text-secondary)]">
                  Add your Firebase Admin service account credentials to{" "}
                  <code className="font-mono">.env.local</code> and run{" "}
                  <code className="font-mono">npm run seed</code> to initialize brands in{" "}
                  <code className="font-mono">tcu-os</code>.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {brands.slice(0, 6).map((brand) => (
                  <Link
                    key={brand.id}
                    href={`/brands/${brand.id}`}
                    className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-slate-50/70"
                  >
                    <div className="flex items-center gap-3">
                      <BrandAvatar code={brand.brandCode} size="sm" />
                      <div>
                        <div className="text-sm font-semibold text-[var(--text-primary)]">
                          {brand.name}
                        </div>
                        <div className="text-xs text-[var(--text-muted)]">
                          {brand.packageName ?? "No package"}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="hidden text-xs font-semibold text-[var(--text-primary)] sm:inline">
                        <CurrencyDisplay
                          amountPaise={brand.monthlyFeePaise}
                          currency={brand.currency}
                        />
                      </span>
                      <StatusBadge status={brand.status} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-[var(--border-subtle)] bg-white p-5 shadow-2xs">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Delivery Phases
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Incremental rollout per <code className="font-mono">docs/IMPLEMENTATION_PLAN.md</code>.
            </p>
            <div className="mt-4 space-y-2.5">
              {ROADMAP.map((item) => (
                <div
                  key={item.phase}
                  className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-3">
                    <CheckCircle2
                      className={`h-4 w-4 shrink-0 ${
                        item.status === "COMPLETED"
                          ? "text-emerald-600"
                          : "text-[var(--text-muted)]"
                      }`}
                    />
                    <div>
                      <span className="text-xs font-bold text-[var(--tcu-navy)]">
                        {item.phase}:
                      </span>{" "}
                      <span className="text-xs text-[var(--text-primary)]">{item.label}</span>
                    </div>
                  </div>
                  <StatusBadge status={item.status} />
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Secondary Column (1/3) */}
        <div className="space-y-6">
          <section className="rounded-xl border border-[var(--border-subtle)] bg-white p-5 shadow-2xs">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Infrastructure Connections
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Live service status for this runtime environment.
            </p>

            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] px-3 py-2.5">
                <div className="flex items-center gap-2.5">
                  <Database className="h-4 w-4 text-[var(--tcu-blue)]" />
                  <div>
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      Cloud Firestore
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">Project: tcu-os</div>
                  </div>
                </div>
                <StatusBadge status={firestoreReachable ? "ACTIVE" : "PENDING"} />
              </div>

              <div className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] px-3 py-2.5">
                <div className="flex items-center gap-2.5">
                  <HardDrive className="h-4 w-4 text-[var(--tcu-blue)]" />
                  <div>
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      Cloudflare R2
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">Bucket: tcu-os</div>
                  </div>
                </div>
                <StatusBadge status={isR2Configured() ? "ACTIVE" : "PENDING"} />
              </div>

              <div className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] px-3 py-2.5">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 text-[var(--tcu-blue)]" />
                  <div>
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      Authentication
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {isAuthEnabled() ? "Session Cookie + RBAC" : "Local Dev Bypass"}
                    </div>
                  </div>
                </div>
                <StatusBadge status={isAuthEnabled() ? "ACTIVE" : "PAUSED"} />
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--tcu-navy)] p-5 text-white shadow-2xs">
            <div className="text-[10.5px] font-bold uppercase tracking-widest text-[var(--tcu-lime)]">
              Operator Session
            </div>
            <div className="mt-2 text-sm font-semibold">{ctx.member.displayName}</div>
            <div className="text-xs text-slate-300">{ctx.email}</div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <span className="rounded bg-white/10 px-2 py-0.5 text-[11px] font-medium text-white">
                {ctx.member.role.replaceAll("_", " ")}
              </span>
              <span className="rounded bg-white/10 px-2 py-0.5 text-[11px] font-medium text-slate-200">
                Org: {ctx.orgId}
              </span>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

function OverviewLiveFallback() {
  return (
    <div className="space-y-6">
      <KpiStripSkeleton count={4} />
      <KpiStripSkeleton count={3} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <TableRowsSkeleton rows={5} />
        </div>
        <div className="h-72 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-white" />
      </div>
    </div>
  );
}

export default async function OverviewPage() {
  const ctx = await requireSession();

  return (
    <div>
      <PageHeader
        eyebrow="Agency Command Center"
        title="Overview"
        description="Consolidated operational visibility across client brands, production readiness, and workspace configuration."
        actions={
          <Link
            href="/brands"
            className="inline-flex items-center rounded-lg bg-[var(--tcu-navy)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--tcu-navy-hover)]"
          >
            Open Brand Directory
          </Link>
        }
      />

      <Suspense fallback={<OverviewLiveFallback />}>
        <OverviewLiveWorkspace ctx={ctx} />
      </Suspense>
    </div>
  );
}
