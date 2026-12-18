import { Suspense } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  CalendarClock,
  Camera,
  CheckCircle2,
  CheckSquare,
  ClipboardCheck,
  FileText,
  IndianRupee,
  Layers,
  MessageSquare,
  Send,
  Users,
} from "lucide-react";
import { CurrencyDisplay, DateTimeDisplay } from "@/components/domain/DisplayFormatters";
import { BrandAvatar, KpiCard } from "@/components/domain/KpiCard";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { PageHeader } from "@/components/layout/PageHeader";
import { KpiStripSkeleton, TableRowsSkeleton } from "@/components/ui/PageSkeletons";
import { getTodayIsoDate } from "@/lib/dates/ist";
import { formatMoneyFromPaise } from "@/lib/money/paise";
import { isAuthTemporarilyDisabled } from "@/server/auth/auth-flag";
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import { canAccessRecord } from "@/server/permissions/rbac";
import { isInvoicePastDue } from "@/server/services/finance";
import { computeTeamWorkload, type MemberWorkloadRow } from "@/server/services/task-workload";
import type {
  ApprovalDoc,
  AuditEventDoc,
  BrandDoc,
  CommunicationDoc,
  ContentItemDoc,
  InvoiceDoc,
  MemberDoc,
  ProductionTaskDoc,
  PublicationDoc,
  ShootDoc,
} from "@/types/domain";

type OverviewSession = Awaited<ReturnType<typeof requireSession>>;

interface AttentionItem {
  id: string;
  kind: "OVERDUE_TASK" | "PENDING_APPROVAL" | "DUE_FOLLOWUP" | "OVERDUE_INVOICE";
  badge: string;
  badgeClass: string;
  title: string;
  subtitle: string;
  href: string;
  sortKey: string;
}

const PIPELINE_STAGES: Array<{
  key: ContentItemDoc["workflowStatus"];
  label: string;
  barClass: string;
}> = [
  { key: "PLANNED", label: "Planned", barClass: "bg-slate-400" },
  { key: "IN_PRODUCTION", label: "In Production", barClass: "bg-sky-500" },
  { key: "IN_REVIEW", label: "In Review", barClass: "bg-amber-500" },
  { key: "APPROVED", label: "Approved", barClass: "bg-indigo-500" },
  { key: "READY_TO_PUBLISH", label: "Ready to Publish", barClass: "bg-violet-500" },
  { key: "PUBLISHED", label: "Published", barClass: "bg-emerald-500" },
];

function formatAuditAction(action: string): string {
  return action
    .toLowerCase()
    .split("_")
    .map((part) => (part ? `${part[0]!.toUpperCase()}${part.slice(1)}` : ""))
    .join(" ");
}

async function OverviewLiveWorkspace({ ctx }: { ctx: OverviewSession }) {
  let brands: BrandDoc[] = [];
  let members: MemberDoc[] = [];
  let contentItems: ContentItemDoc[] = [];
  let upcomingShoots: ShootDoc[] = [];
  let scheduledPosts: PublicationDoc[] = [];
  let overdueTasks: ProductionTaskDoc[] = [];
  let pendingApprovals: ApprovalDoc[] = [];
  let dueFollowUps: CommunicationDoc[] = [];
  let overdueInvoices: InvoiceDoc[] = [];
  let workloadRows: MemberWorkloadRow[] = [];
  let publishedThisMonthCount = 0;
  let outstandingReceivablesPaise = 0;
  let overdueReceivablesPaise = 0;
  let recentAudits: AuditEventDoc[] = [];

  try {
    const [
      brandSnap,
      memberSnap,
      contentSnap,
      shootSnap,
      taskSnap,
      approvalSnap,
      pubSnap,
      commSnap,
      invSnap,
      auditSnap,
    ] = await Promise.all([
      orgCollection("brands", ctx.orgId).orderBy("name", "asc").get(),
      canAccessRecord(ctx.member, "users", "read")
        ? orgCollection("members", ctx.orgId).get()
        : Promise.resolve(null),
      canAccessRecord(ctx.member, "content", "read")
        ? orgCollection("contentItems", ctx.orgId).get()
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
      canAccessRecord(ctx.member, "publishing", "read")
        ? orgCollection("publications", ctx.orgId).get()
        : Promise.resolve(null),
      canAccessRecord(ctx.member, "communications", "read")
        ? orgCollection("communications", ctx.orgId).get()
        : Promise.resolve(null),
      canAccessRecord(ctx.member, "invoices", "read")
        ? orgCollection("invoices", ctx.orgId).get()
        : Promise.resolve(null),
      canAccessRecord(ctx.member, "auditEvents", "read")
        ? orgCollection("auditEvents", ctx.orgId).orderBy("createdAt", "desc").limit(6).get()
        : Promise.resolve(null),
    ]);

    const now = new Date();
    const nowMs = now.getTime();
    const monthPrefix = getTodayIsoDate().slice(0, 7);

    brands = brandSnap.docs
      .map((d) => d.data() as BrandDoc)
      .filter((b) => canAccessRecord(ctx.member, "brands", "read", b.id));

    if (memberSnap && !memberSnap.empty) {
      members = memberSnap.docs.map((d) => d.data() as MemberDoc).filter((m) => m.isActive);
    }

    if (contentSnap) {
      contentItems = contentSnap.docs
        .map((d) => d.data() as ContentItemDoc)
        .filter((c) => canAccessRecord(ctx.member, "content", "read", c.brandId) && !c.archivedAt);
    }

    if (shootSnap) {
      upcomingShoots = shootSnap.docs
        .map((d) => d.data() as ShootDoc)
        .filter(
          (s) =>
            canAccessRecord(ctx.member, "shoots", "read", s.brandId) &&
            s.status !== "CANCELLED" &&
            s.status !== "COMPLETED" &&
            Date.parse(s.endsAt) >= nowMs,
        )
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    }

    let visibleTasks: ProductionTaskDoc[] = [];
    if (taskSnap) {
      visibleTasks = taskSnap.docs
        .map((d) => d.data() as ProductionTaskDoc)
        .filter(
          (t) => t.assigneeId === ctx.uid || canAccessRecord(ctx.member, "tasks", "read", t.brandId),
        );
      overdueTasks = visibleTasks
        .filter(
          (t) => t.status !== "COMPLETED" && Boolean(t.dueAt) && Date.parse(t.dueAt as string) < nowMs,
        )
        .sort((a, b) => (a.dueAt ?? "").localeCompare(b.dueAt ?? ""));
      if (members.length > 0) {
        workloadRows = computeTeamWorkload({ members, tasks: visibleTasks, now })
          .sort((a, b) => b.openTasks - a.openTasks || b.overdueTasks - a.overdueTasks)
          .slice(0, 5);
      }
    }

    if (approvalSnap) {
      pendingApprovals = approvalSnap.docs
        .map((d) => d.data() as ApprovalDoc)
        .filter(
          (a) => canAccessRecord(ctx.member, "approvals", "read", a.brandId) && a.status === "PENDING",
        )
        .sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
    }

    if (pubSnap) {
      const pubs = pubSnap.docs
        .map((d) => d.data() as PublicationDoc)
        .filter((p) => canAccessRecord(ctx.member, "publishing", "read", p.brandId));
      publishedThisMonthCount = pubs.filter(
        (p) =>
          p.status === "PUBLISHED" &&
          Boolean(p.publishedAt) &&
          (p.publishedAt as string).startsWith(monthPrefix),
      ).length;
      scheduledPosts = pubs
        .filter((p) => p.status === "SCHEDULED" && Boolean(p.scheduledAt))
        .sort((a, b) => (a.scheduledAt ?? "").localeCompare(b.scheduledAt ?? ""));
    }

    if (commSnap) {
      dueFollowUps = commSnap.docs
        .map((d) => d.data() as CommunicationDoc)
        .filter(
          (c) =>
            canAccessRecord(ctx.member, "communications", "read", c.brandId) &&
            c.status !== "RESOLVED" &&
            Boolean(c.followUpAt) &&
            Date.parse(c.followUpAt as string) <= nowMs + 86_400_000,
        )
        .sort((a, b) => (a.followUpAt ?? "").localeCompare(b.followUpAt ?? ""));
    }

    if (invSnap) {
      const visibleInvoices = invSnap.docs
        .map((d) => d.data() as InvoiceDoc)
        .filter((inv) => canAccessRecord(ctx.member, "invoices", "read", inv.brandId));

      outstandingReceivablesPaise = visibleInvoices
        .filter(
          (inv) => inv.status !== "DRAFT" && inv.status !== "CANCELLED" && inv.outstandingPaise > 0,
        )
        .reduce((sum, inv) => sum + inv.outstandingPaise, 0);

      overdueInvoices = visibleInvoices
        .filter((inv) => isInvoicePastDue(inv, now))
        .sort((a, b) => (a.dueAt ?? "").localeCompare(b.dueAt ?? ""));

      overdueReceivablesPaise = overdueInvoices.reduce(
        (sum, inv) => sum + inv.outstandingPaise,
        0,
      );
    }

    if (auditSnap) {
      recentAudits = auditSnap.docs.map((d) => d.data() as AuditEventDoc);
    }
  } catch (err) {
    if (!isAuthTemporarilyDisabled()) {
      console.warn("[Overview] Firestore read skipped:", err instanceof Error ? err.message : err);
    }
  }

  const activeBrandsCount = brands.filter((b) => b.status === "ACTIVE").length;
  const totalRetainerPaise = brands
    .filter((b) => b.status === "ACTIVE")
    .reduce((sum, b) => sum + (b.monthlyFeePaise || 0), 0);
  const canViewFinanceKpi = canAccessRecord(ctx.member, "invoices", "read");

  const activePipelineCount = contentItems.filter(
    (c) => c.workflowStatus !== "PUBLISHED" && c.workflowStatus !== "CANCELLED",
  ).length;
  const totalPipelineDenominator = Math.max(
    contentItems.filter((c) => c.workflowStatus !== "CANCELLED").length,
    1,
  );

  // Build unified "Needs Attention" queue
  const attentionQueue: AttentionItem[] = [
    ...overdueInvoices.slice(0, 3).map((inv) => ({
      id: `inv-${inv.id}`,
      kind: "OVERDUE_INVOICE" as const,
      badge: "Overdue Invoice",
      badgeClass: "bg-rose-50 text-rose-800 border-rose-200",
      title: `${inv.brandName} · ${inv.invoiceNumber}`,
      subtitle: `${formatMoneyFromPaise(inv.outstandingPaise, inv.currency)} outstanding`,
      href: `/finance/invoices/${inv.id}`,
      sortKey: inv.dueAt ?? inv.createdAt,
    })),
    ...pendingApprovals.slice(0, 3).map((app) => ({
      id: `app-${app.id}`,
      kind: "PENDING_APPROVAL" as const,
      badge: `${app.reviewType} Approval`,
      badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
      title: `${app.brandName} · ${app.contentTitle}`,
      subtitle: `Rev ${app.revisionNumber}${app.reviewerName ? ` · Reviewer: ${app.reviewerName}` : ""}`,
      href: "/approvals",
      sortKey: app.submittedAt,
    })),
    ...overdueTasks.slice(0, 3).map((task) => ({
      id: `task-${task.id}`,
      kind: "OVERDUE_TASK" as const,
      badge: "Overdue Task",
      badgeClass: "bg-orange-50 text-orange-800 border-orange-200",
      title: `${task.brandName ? `${task.brandName} · ` : ""}${task.title}`,
      subtitle: task.assigneeName ? `Assigned to ${task.assigneeName}` : "Unassigned",
      href: "/tasks",
      sortKey: task.dueAt ?? task.createdAt,
    })),
    ...dueFollowUps.slice(0, 3).map((comm) => ({
      id: `comm-${comm.id}`,
      kind: "DUE_FOLLOWUP" as const,
      badge: "Follow-up",
      badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
      title: `${comm.brandName} · ${comm.channel}`,
      subtitle: comm.summary,
      href: "/communications",
      sortKey: comm.followUpAt ?? comm.occurredAt,
    })),
  ].slice(0, 8);

  const prioritizedBrands = [...brands]
    .sort((a, b) => {
      if (a.status === "ACTIVE" && b.status !== "ACTIVE") return -1;
      if (a.status !== "ACTIVE" && b.status === "ACTIVE") return 1;
      return b.monthlyFeePaise - a.monthlyFeePaise;
    })
    .slice(0, 6);

  return (
    <>
      {/* Row 1: Executive Portfolio & Delivery KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Active Brands"
          value={String(activeBrandsCount)}
          hint={`${brands.length} total accounts · ${formatMoneyFromPaise(totalRetainerPaise, "INR")}/mo retainers`}
          href="/brands"
          accent="blue"
          icon={<Briefcase className="h-4 w-4" />}
        />
        <KpiCard
          label="Content in Pipeline"
          value={String(activePipelineCount)}
          hint={`${contentItems.length} active total items`}
          href="/content"
          accent="blue"
          icon={<Layers className="h-4 w-4" />}
        />
        <KpiCard
          label="Published This Month"
          value={String(publishedThisMonthCount)}
          hint="Verified live placements"
          href="/publishing"
          accent="green"
          icon={<Send className="h-4 w-4" />}
        />
        {canViewFinanceKpi ? (
          <KpiCard
            label="Outstanding Receivables"
            value={formatMoneyFromPaise(outstandingReceivablesPaise, "INR")}
            hint={
              overdueInvoices.length > 0
                ? `${overdueInvoices.length} overdue (${formatMoneyFromPaise(overdueReceivablesPaise, "INR")})`
                : "No past-due invoices"
            }
            href="/finance"
            accent="green"
            icon={<IndianRupee className="h-4 w-4" />}
          />
        ) : (
          <KpiCard
            label="Active Team"
            value={String(members.length || 1)}
            hint={`Role: ${ctx.member.role.replaceAll("_", " ")}`}
            href="/team"
            icon={<Users className="h-4 w-4" />}
          />
        )}
      </div>

      {/* Row 2: Daily Attention & Operations Pulse */}
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Upcoming Shoots"
          value={String(upcomingShoots.length)}
          hint="Scheduled & planned"
          href="/shoots"
          accent="blue"
          icon={<Camera className="h-4 w-4" />}
        />
        <KpiCard
          label="Pending Approvals"
          value={String(pendingApprovals.length)}
          hint="Internal & client queues"
          href="/approvals"
          accent="green"
          icon={<ClipboardCheck className="h-4 w-4" />}
        />
        <KpiCard
          label="Overdue Tasks"
          value={String(overdueTasks.length)}
          hint="Open items past due"
          href="/tasks"
          icon={<CheckSquare className="h-4 w-4" />}
        />
        <KpiCard
          label="Follow-Ups Due"
          value={String(dueFollowUps.length)}
          hint="Due today or overdue"
          href="/communications"
          icon={<MessageSquare className="h-4 w-4" />}
        />
      </div>

      {/* Main 2/3 + Secondary 1/3 Workspace Grid */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Main Column */}
        <div className="space-y-6 lg:col-span-2">
          {/* Attention Queue */}
          <section className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white shadow-2xs">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <div>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    Action Queue
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Approvals waiting, overdue tasks, follow-ups, and past-due invoices.
                  </p>
                </div>
              </div>
              <Link
                href="/notifications"
                className="text-xs font-semibold text-[var(--tcu-blue)] hover:underline"
              >
                Notifications →
              </Link>
            </div>

            {attentionQueue.length === 0 ? (
              <div className="flex items-center gap-3 px-5 py-7">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <div>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    All operational queues are clear
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    No overdue tasks, pending approvals, or past-due invoices require immediate action.
                  </p>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {attentionQueue.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="flex items-center justify-between gap-4 px-5 py-3 transition hover:bg-slate-50/80"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${item.badgeClass}`}
                        >
                          {item.badge}
                        </span>
                        <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                          {item.title}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
                        {item.subtitle}
                      </p>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Upcoming Shoots & Scheduled Posts Split */}
          <div className="grid gap-6 md:grid-cols-2">
            <section className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white shadow-2xs">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
                <div className="flex items-center gap-2">
                  <Camera className="h-4 w-4 text-[var(--tcu-blue)]" />
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    Upcoming Shoots
                  </h2>
                </div>
                <Link
                  href="/shoots"
                  className="text-xs font-semibold text-[var(--tcu-blue)] hover:underline"
                >
                  Calendar →
                </Link>
              </div>
              {upcomingShoots.length === 0 ? (
                <div className="px-4 py-6 text-xs text-[var(--text-muted)]">
                  No shoots scheduled.{" "}
                  <Link href="/shoots?new=1" className="font-semibold text-[var(--tcu-blue)] hover:underline">
                    Schedule a shoot
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {upcomingShoots.slice(0, 4).map((shoot) => (
                    <Link
                      key={shoot.id}
                      href="/shoots"
                      className="block px-4 py-2.5 transition hover:bg-slate-50/70"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                          {shoot.brandName} · {shoot.title}
                        </span>
                        <StatusBadge status={shoot.status} />
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                        <CalendarClock className="h-3 w-3 shrink-0" />
                        <DateTimeDisplay value={shoot.startsAt} />
                        <span>· {shoot.location}</span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            <section className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white shadow-2xs">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
                <div className="flex items-center gap-2">
                  <Send className="h-4 w-4 text-emerald-600" />
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    Scheduled Posts
                  </h2>
                </div>
                <Link
                  href="/publishing"
                  className="text-xs font-semibold text-[var(--tcu-blue)] hover:underline"
                >
                  Tracker →
                </Link>
              </div>
              {scheduledPosts.length === 0 ? (
                <div className="px-4 py-6 text-xs text-[var(--text-muted)]">
                  No posts currently queued.{" "}
                  <Link href="/publishing?new=1" className="font-semibold text-[var(--tcu-blue)] hover:underline">
                    Schedule a post
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {scheduledPosts.slice(0, 4).map((post) => (
                    <Link
                      key={post.id}
                      href="/publishing"
                      className="block px-4 py-2.5 transition hover:bg-slate-50/70"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                          {post.brandName} · {post.contentTitle}
                        </span>
                        <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                          {post.platform}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                        {post.scheduledAt ? <DateTimeDisplay value={post.scheduledAt} /> : "Unscheduled"}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Client Brand Portfolio */}
          <section className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white shadow-2xs">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
              <div>
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Client Brand Portfolio
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Top active accounts & monthly retainers.
                </p>
              </div>
              <Link
                href="/brands"
                className="text-xs font-semibold text-[var(--tcu-blue)] hover:underline"
              >
                All brands ({brands.length}) →
              </Link>
            </div>

            {prioritizedBrands.length === 0 ? (
              <div className="px-5 py-8 text-center text-xs text-[var(--text-muted)]">
                No brands added yet.{" "}
                <Link href="/brands?new=1" className="font-semibold text-[var(--tcu-blue)] hover:underline">
                  Create your first brand
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {prioritizedBrands.map((brand) => (
                  <Link
                    key={brand.id}
                    href={`/brands/${brand.id}`}
                    className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-slate-50/70"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <BrandAvatar name={brand.name} size="sm" />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-[var(--text-primary)]">
                          {brand.name}
                        </div>
                        <div className="truncate text-xs text-[var(--text-muted)]">
                          {brand.packageName ?? brand.engagementType ?? "Retainer"}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-4">
                      <span className="hidden text-xs font-semibold tabular-nums text-[var(--text-primary)] sm:inline">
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
        </div>

        {/* Secondary Column (1/3) */}
        <div className="space-y-6">
          {/* Content Pipeline Breakdown */}
          <section className="rounded-xl border border-[var(--border-subtle)] bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[var(--tcu-blue)]" />
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Content Pipeline
                </h2>
              </div>
              <Link href="/content" className="text-xs font-semibold text-[var(--tcu-blue)] hover:underline">
                Board →
              </Link>
            </div>
            <div className="mt-4 space-y-2.5">
              {PIPELINE_STAGES.map((stage) => {
                const count = contentItems.filter((c) => c.workflowStatus === stage.key).length;
                const pct = Math.round((count / totalPipelineDenominator) * 100);
                return (
                  <div key={stage.key}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[var(--text-secondary)]">{stage.label}</span>
                      <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                        {count}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                      <div
                        className={`h-full rounded-full transition-all ${stage.barClass}`}
                        style={{ width: `${Math.max(pct, count > 0 ? 6 : 0)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Team Workload */}
          <section className="rounded-xl border border-[var(--border-subtle)] bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[var(--tcu-navy)]" />
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Team Workload
                </h2>
              </div>
              <Link href="/team" className="text-xs font-semibold text-[var(--tcu-blue)] hover:underline">
                Team ({members.length}) →
              </Link>
            </div>
            {workloadRows.length === 0 ? (
              <p className="mt-3 text-xs text-[var(--text-muted)]">
                No active team task assignments yet.
              </p>
            ) : (
              <div className="mt-3.5 space-y-2.5">
                {workloadRows.map((row) => (
                  <div
                    key={row.uid}
                    className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
                        {row.displayName}
                      </div>
                      <div className="text-[10.5px] text-[var(--text-muted)]">
                        {row.role.replaceAll("_", " ")}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 text-xs tabular-nums">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {row.openTasks} open
                      </span>
                      {row.overdueTasks > 0 && (
                        <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-800">
                          {row.overdueTasks} late
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Recent Activity */}
          {recentAudits.length > 0 && (
            <section className="rounded-xl border border-[var(--border-subtle)] bg-white p-5 shadow-2xs">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Recent Activity
                </h2>
                <Link href="/reports" className="text-xs font-semibold text-[var(--tcu-blue)] hover:underline">
                  Reports →
                </Link>
              </div>
              <div className="mt-3 space-y-2">
                {recentAudits.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                  >
                    <div className="font-semibold text-[var(--tcu-navy)]">
                      {formatAuditAction(ev.action)}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                      {ev.entityType} · <DateTimeDisplay value={ev.createdAt} />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </>
  );
}

function OverviewLiveFallback() {
  return (
    <div className="space-y-6">
      <KpiStripSkeleton count={4} />
      <KpiStripSkeleton count={4} />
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
  const canCreateInvoice = canAccessRecord(ctx.member, "invoices", "create");

  return (
    <div>
      <PageHeader
        eyebrow="The Creative Unit · Command Center"
        title="Dashboard"
        description="Real-time view of brand retainers, content production pipeline, upcoming shoots, and priority follow-ups."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/content?new=1"
              className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-xs font-semibold text-[var(--tcu-navy)] transition hover:bg-[var(--bg-subtle)]"
            >
              + New Content
            </Link>
            {canCreateInvoice && (
              <Link
                href="/finance"
                className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-xs font-semibold text-[var(--tcu-navy)] transition hover:bg-[var(--bg-subtle)]"
              >
                Finance & Invoices
              </Link>
            )}
            <Link
              href="/brands"
              className="inline-flex items-center rounded-lg bg-[var(--tcu-navy)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--tcu-navy-hover)]"
            >
              Open Brand Directory
            </Link>
          </div>
        }
      />

      <Suspense fallback={<OverviewLiveFallback />}>
        <OverviewLiveWorkspace ctx={ctx} />
      </Suspense>
    </div>
  );
}
