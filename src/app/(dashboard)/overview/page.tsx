import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  CalendarClock,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  IndianRupee,
  Layers,
  Mail,
  MessageSquare,
  Phone,
  Send,
  Users,
} from "lucide-react";
import { DashboardGreeting } from "@/components/domain/DashboardGreeting";
import { CurrencyDisplay, DateTimeDisplay } from "@/components/domain/DisplayFormatters";
import { BrandAvatar, KpiCard } from "@/components/domain/KpiCard";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { PageHeader } from "@/components/layout/PageHeader";
import { KpiStripSkeleton, TableRowsSkeleton } from "@/components/ui/PageSkeletons";
import { formatMoneyFromPaise } from "@/lib/money/paise";
import { isAuthTemporarilyDisabled } from "@/server/auth/auth-flag";
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import { canAccessRecord } from "@/server/permissions/rbac";
import { isInvoicePastDue } from "@/features/finance/services/finance";
import {
  formatRoleLabel,
  type ApprovalDoc,
  type BrandDoc,
  type CommunicationDoc,
  type ContentItemDoc,
  type InvoiceDoc,
  type MemberDoc,
  type ProductionTaskDoc,
  type PublicationDoc,
  type ShootDoc,
} from "@/types/domain";

type OverviewSession = Awaited<ReturnType<typeof requireSession>>;

interface AttentionItem {
  id: string;
  badge: string;
  badgeClass: string;
  title: string;
  subtitle: string;
  href: string;
}

const PIPELINE_STAGES: Array<{
  key: ContentItemDoc["workflowStatus"];
  label: string;
  barClass: string;
}> = [
    { key: "PLANNED", label: "Planned", barClass: "bg-[#A39E93]" },
    { key: "IN_PRODUCTION", label: "In Production", barClass: "bg-[#25547E]" },
    { key: "IN_REVIEW", label: "In Review", barClass: "bg-[#A8844C]" },
    { key: "APPROVED", label: "Approved", barClass: "bg-[#346273]" },
    { key: "READY_TO_PUBLISH", label: "Ready to Publish", barClass: "bg-[#0F172A]" },
    { key: "PUBLISHED", label: "Published", barClass: "bg-[#2E6F5E]" },
  ];

async function OverviewLiveWorkspace({ ctx }: { ctx: OverviewSession }) {
  let brands: BrandDoc[] = [];
  let contentItems: ContentItemDoc[] = [];
  let upcomingShoots: ShootDoc[] = [];
  let scheduledPosts: PublicationDoc[] = [];
  let overdueTasks: ProductionTaskDoc[] = [];
  let pendingApprovals: ApprovalDoc[] = [];
  let dueFollowUps: CommunicationDoc[] = [];
  let overdueInvoices: InvoiceDoc[] = [];
  let teamMembers: MemberDoc[] = [ctx.member];
  let outstandingReceivablesPaise = 0;
  let overdueReceivablesPaise = 0;

  try {
    const [
      brandSnap,
      contentSnap,
      shootSnap,
      taskSnap,
      approvalSnap,
      pubSnap,
      commSnap,
      invSnap,
      memberSnap,
    ] = await Promise.all([
      orgCollection("brands", ctx.orgId).orderBy("name", "asc").limit(100).get(),
      canAccessRecord(ctx.member, "content", "read")
        ? orgCollection("contentItems", ctx.orgId).limit(200).get()
        : Promise.resolve(null),
      canAccessRecord(ctx.member, "shoots", "read")
        ? orgCollection("shoots", ctx.orgId).limit(100).get()
        : Promise.resolve(null),
      canAccessRecord(ctx.member, "tasks", "read")
        ? orgCollection("productionTasks", ctx.orgId).limit(200).get()
        : Promise.resolve(null),
      canAccessRecord(ctx.member, "approvals", "read")
        ? orgCollection("approvals", ctx.orgId).limit(100).get()
        : Promise.resolve(null),
      canAccessRecord(ctx.member, "publishing", "read")
        ? orgCollection("publications", ctx.orgId).limit(100).get()
        : Promise.resolve(null),
      canAccessRecord(ctx.member, "communications", "read")
        ? orgCollection("communications", ctx.orgId).limit(100).get()
        : Promise.resolve(null),
      canAccessRecord(ctx.member, "invoices", "read")
        ? orgCollection("invoices", ctx.orgId).limit(100).get()
        : Promise.resolve(null),
      orgCollection("members", ctx.orgId).orderBy("displayName", "asc").limit(100).get(),
    ]);

    const now = new Date();
    const nowMs = now.getTime();

    brands = brandSnap.docs
      .map((d) => d.data() as BrandDoc)
      .filter((b) => canAccessRecord(ctx.member, "brands", "read", b.id));

    if (!memberSnap.empty) {
      teamMembers = memberSnap.docs
        .map((d) => d.data() as MemberDoc)
        .filter((m) => m.isActive);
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

    if (taskSnap) {
      overdueTasks = taskSnap.docs
        .map((d) => d.data() as ProductionTaskDoc)
        .filter(
          (t) =>
            (t.assigneeId === ctx.uid || canAccessRecord(ctx.member, "tasks", "read", t.brandId)) &&
            t.status !== "COMPLETED" &&
            Boolean(t.dueAt) &&
            Date.parse(t.dueAt as string) < nowMs,
        )
        .sort((a, b) => (a.dueAt ?? "").localeCompare(b.dueAt ?? ""));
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
      scheduledPosts = pubSnap.docs
        .map((d) => d.data() as PublicationDoc)
        .filter(
          (p) =>
            canAccessRecord(ctx.member, "publishing", "read", p.brandId) &&
            p.status === "SCHEDULED" &&
            Boolean(p.scheduledAt),
        )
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

  const attentionQueue: AttentionItem[] = [
    ...overdueInvoices.slice(0, 2).map((inv) => ({
      id: `inv-${inv.id}`,
      badge: "Overdue Invoice",
      badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
      title: `${inv.brandName} · ${inv.invoiceNumber}`,
      subtitle: `${formatMoneyFromPaise(inv.outstandingPaise, inv.currency)} outstanding`,
      href: `/finance/invoices/${inv.id}`,
    })),
    ...pendingApprovals.slice(0, 2).map((app) => ({
      id: `app-${app.id}`,
      badge: `${app.reviewType} Approval`,
      badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
      title: `${app.brandName} · ${app.contentTitle}`,
      subtitle: `Rev ${app.revisionNumber}${app.reviewerName ? ` · ${app.reviewerName}` : ""}`,
      href: "/production/approvals",
    })),
    ...overdueTasks.slice(0, 2).map((task) => ({
      id: `task-${task.id}`,
      badge: "Overdue Task",
      badgeClass: "bg-orange-50 text-orange-800 border-orange-200",
      title: `${task.brandName ? `${task.brandName} · ` : ""}${task.title}`,
      subtitle: task.assigneeName ? `Assigned to ${task.assigneeName}` : "Unassigned",
      href: "/tasks",
    })),
    ...dueFollowUps.slice(0, 2).map((comm) => ({
      id: `comm-${comm.id}`,
      badge: "Follow-up",
      badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
      title: `${comm.brandName} · ${comm.channel}`,
      subtitle: comm.summary,
      href: "/brands/communications",
    })),
  ].slice(0, 6);

  const prioritizedBrands = brands
    .filter((b) => b.status !== "ARCHIVED")
    .sort((a, b) => {
      if (a.status === "ACTIVE" && b.status !== "ACTIVE") return -1;
      if (a.status !== "ACTIVE" && b.status === "ACTIVE") return 1;
      return b.monthlyFeePaise - a.monthlyFeePaise;
    })
    .slice(0, 5);

  return (
    <div className="space-y-6 rounded-2xl border border-[var(--ice-border)] bg-gradient-to-br from-[var(--ice-bg)] via-[var(--ice-surface)] to-[var(--wine-soft)]/55 p-4 sm:p-5">
      {/* 4 Focused KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Active Brands"
          value={String(activeBrandsCount)}
          hint={`${brands.length} total accounts · ${formatMoneyFromPaise(totalRetainerPaise, "INR")}/mo`}
          href="/brands"
          icon={<Briefcase className="h-4 w-4" />}
        />
        <KpiCard
          label="Content in Pipeline"
          value={String(activePipelineCount)}
          hint={`${contentItems.length} active total items`}
          href="/content"
          icon={<Layers className="h-4 w-4" />}
        />
        <KpiCard
          label="Upcoming Shoots"
          value={String(upcomingShoots.length)}
          hint="Scheduled & planned"
          href="/production/shoots"
          icon={<Camera className="h-4 w-4" />}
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
            icon={<IndianRupee className="h-4 w-4" />}
          />
        ) : (
          <KpiCard
            label="Pending Approvals"
            value={String(pendingApprovals.length)}
            hint="Internal & client queues"
            href="/production/approvals"
            icon={<ClipboardCheck className="h-4 w-4" />}
          />
        )}
      </div>

      {/* Concise 2-Column Workspace */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Left 2/3: Action Queue + Upcoming Shoots & Scheduled Posts */}
        <div className="space-y-6 lg:col-span-2">
          <section className="overflow-hidden rounded-xl border border-[var(--ice-border)] bg-white/95 shadow-2xs">
            <div className="flex items-center justify-between border-b border-[var(--ice-border)] bg-[var(--ice-surface)] px-5 py-3.5">
              <div>
                <h2 className="text-sm font-semibold text-[var(--wine)]">Action Queue</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Items needing attention today across tasks, approvals, follow-ups, and invoices.
                </p>
              </div>
              <Link
                href="/account/notifications"
                className="text-xs font-semibold text-[var(--wine-muted)] hover:text-[var(--wine)] hover:underline"
              >
                Notifications →
              </Link>
            </div>

            {attentionQueue.length === 0 ? (
              <div className="flex items-center gap-3 px-5 py-7">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <div>
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    All queues are clear
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    No overdue tasks, pending approvals, or past-due invoices right now.
                  </p>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {attentionQueue.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="flex items-center justify-between gap-4 px-5 py-3 transition hover:bg-[var(--bg-canvas)]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${item.badgeClass}`}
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

          <div className="grid gap-6 md:grid-cols-2">
            <section className="overflow-hidden rounded-xl border border-[var(--ice-border)] bg-white/95 shadow-2xs">
              <div className="flex items-center justify-between border-b border-[var(--ice-border)] bg-[var(--ice-surface)] px-4 py-3">
                <div className="flex items-center gap-2">
                  <Camera className="h-4 w-4 text-[var(--ice-accent)]" />
                  <h2 className="text-sm font-semibold text-[var(--wine)]">
                    Upcoming Shoots
                  </h2>
                </div>
                <Link href="/production/shoots" className="text-xs font-semibold text-[var(--ice-accent)] hover:underline">
                  View all →
                </Link>
              </div>
              {upcomingShoots.length === 0 ? (
                <div className="px-4 py-6 text-xs text-[var(--text-muted)]">
                  No shoots scheduled.{" "}
                  <Link href="/production/shoots?new=1" className="font-medium text-[var(--tcu-blue)] hover:underline">
                    Schedule a shoot
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {upcomingShoots.slice(0, 3).map((shoot) => (
                    <Link
                      key={shoot.id}
                      href="/production/shoots"
                      className="block px-4 py-2.5 transition hover:bg-[var(--bg-canvas)]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                          {shoot.brandName} · {shoot.title}
                        </span>
                        <StatusBadge status={shoot.status} />
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                        <CalendarClock className="h-3 w-3 shrink-0" />
                        <DateTimeDisplay value={shoot.startsAt} />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            <section className="overflow-hidden rounded-xl border border-[var(--ice-border)] bg-white/95 shadow-2xs">
              <div className="flex items-center justify-between border-b border-[var(--ice-border)] bg-[var(--ice-surface)] px-4 py-3">
                <div className="flex items-center gap-2">
                  <Send className="h-4 w-4 text-[var(--wine-muted)]" />
                  <h2 className="text-sm font-semibold text-[var(--wine)]">
                    Scheduled Posts
                  </h2>
                </div>
                <Link href="/production/publishing" className="text-xs font-semibold text-[var(--ice-accent)] hover:underline">
                  View all →
                </Link>
              </div>
              {scheduledPosts.length === 0 ? (
                <div className="px-4 py-6 text-xs text-[var(--text-muted)]">
                  No posts currently queued.{" "}
                  <Link href="/production/publishing?new=1" className="font-medium text-[var(--tcu-blue)] hover:underline">
                    Schedule a post
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {scheduledPosts.slice(0, 3).map((post) => (
                    <Link
                      key={post.id}
                      href="/production/publishing"
                      className="block px-4 py-2.5 transition hover:bg-[var(--bg-canvas)]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                          {post.brandName} · {post.contentTitle}
                        </span>
                        <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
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

          {/* Team & Org Chart Preview (Balanced 2-column grid in main area) */}
          <section className="overflow-hidden rounded-xl border border-[var(--ice-border)] bg-white/95 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ice-border)] bg-[var(--ice-surface)] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[var(--wine)]" />
                <div>
                  <h2 className="text-sm font-semibold text-[var(--wine)]">
                    Team &amp; Org Chart
                  </h2>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    View designations, reporting structure, and direct contact details.
                  </p>
                </div>
              </div>
              <Link
                href="/people/team?tab=orgchart"
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--wine-border)] bg-[var(--wine-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--wine)] transition hover:bg-white"
              >
                Preview Org Chart ({teamMembers.length}) →
              </Link>
            </div>

            <div className="grid gap-3 p-4 sm:grid-cols-2">
              {teamMembers.slice(0, 6).map((member) => {
                const initials = member.displayName
                  .trim()
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((p) => p[0] ?? "")
                  .join("")
                  .toUpperCase();
                return (
                  <div
                    key={member.uid}
                    className="tcu-card-interactive flex items-start justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/45 p-3.5"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--wine)] text-[11px] font-bold text-[var(--ice-bg)]">
                        {initials || "TC"}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
                          {member.displayName}
                        </div>
                        <div className="truncate text-[11px] font-medium text-[var(--tcu-blue)]">
                          {member.designation || formatRoleLabel(member.role)}
                        </div>
                        <div className="mt-1.5 space-y-0.5 text-[11px] text-[var(--text-muted)]">
                          {member.email ? (
                            <a
                              href={`mailto:${member.email}`}
                              className="flex items-center gap-1.5 truncate hover:text-[var(--tcu-blue)] hover:underline"
                            >
                              <Mail className="h-3 w-3 shrink-0" />
                              <span className="truncate">{member.email}</span>
                            </a>
                          ) : null}
                          {member.phone ? (
                            <a
                              href={`tel:${member.phone}`}
                              className="flex items-center gap-1.5 truncate hover:text-[var(--tcu-blue)] hover:underline"
                            >
                              <Phone className="h-3 w-3 shrink-0" />
                              <span className="truncate tabular-nums">{member.phone}</span>
                            </a>
                          ) : null}
                        </div>
                      </div>
                    </div>
                    {member.uid !== ctx.uid ? (
                      <Link
                        href={`/people/connect?dm=${encodeURIComponent(member.uid)}`}
                        aria-label={`Message ${member.displayName}`}
                        className="mt-0.5 rounded-lg border border-[var(--border-subtle)] bg-white p-1.5 text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--tcu-blue)]"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                      </Link>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right 1/3: Content Pipeline + Client Brands */}
        <div className="space-y-6">
          <section className="rounded-xl border border-[var(--ice-border)] bg-white/95 p-5 shadow-2xs">
            <div className="flex items-center justify-between border-b border-[var(--ice-border)] pb-3">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[var(--wine)]" />
                <h2 className="text-sm font-semibold text-[var(--wine)]">
                  Content Pipeline
                </h2>
              </div>
              <Link href="/content" className="text-xs font-semibold text-[var(--ice-accent)] hover:underline">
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
                      <span className="text-[var(--text-secondary)]">{stage.label}</span>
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
            <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[var(--border-subtle)] pt-3">
              <Link
                href="/production/shoots"
                className="rounded-md border border-[var(--border-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)]"
              >
                Shoots
              </Link>
              <Link
                href="/production/editing"
                className="rounded-md border border-[var(--border-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)]"
              >
                Editing
              </Link>
              <Link
                href="/production/approvals"
                className="rounded-md border border-[var(--border-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)]"
              >
                Approvals
              </Link>
              <Link
                href="/production/publishing"
                className="rounded-md border border-[var(--border-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)]"
              >
                Publishing
              </Link>
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-[var(--ice-border)] bg-white/95 shadow-2xs">
            <div className="flex items-center justify-between border-b border-[var(--ice-border)] bg-[var(--ice-surface)] px-5 py-3.5">
              <h2 className="text-sm font-semibold text-[var(--wine)]">Client Brands</h2>
              <Link href="/brands" className="text-xs font-semibold text-[var(--ice-accent)] hover:underline">
                All ({brands.length}) →
              </Link>
            </div>

            {prioritizedBrands.length === 0 ? (
              <div className="px-5 py-6 text-center text-xs text-[var(--text-muted)]">
                No brands yet.{" "}
                <Link href="/brands?new=1" className="font-medium text-[var(--tcu-blue)] hover:underline">
                  Add a brand
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {prioritizedBrands.map((brand) => (
                  <Link
                    key={brand.id}
                    href={`/brands/${brand.id}`}
                    className="flex items-center justify-between gap-3 px-5 py-3 transition hover:bg-[var(--bg-canvas)]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <BrandAvatar name={brand.name} size="sm" />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
                          {brand.name}
                        </div>
                        <div className="truncate text-[11px] text-[var(--text-muted)]">
                          <CurrencyDisplay
                            amountPaise={brand.monthlyFeePaise}
                            currency={brand.currency}
                          />
                          /mo
                        </div>
                      </div>
                    </div>
                    <StatusBadge status={brand.status} />
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function OverviewLiveFallback() {
  return (
    <div className="animate-tcu-in space-y-6">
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
    </div>
  );
}

export default async function OverviewPage() {
  const ctx = await requireSession();
  const canCreateInvoice = canAccessRecord(ctx.member, "invoices", "create");
  const firstName = ctx.member.displayName?.trim().split(/\s+/)[0] || "Team";

  return (
    <div>
      <PageHeader
        title={<DashboardGreeting firstName={firstName} />}
        description="Your daily studio overview — clients, deliverables, shoots, priorities, and team directory."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/people/team?tab=orgchart"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--ice-border)] bg-[var(--ice-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ice-accent)] transition hover:bg-[var(--ice-bg)]"
            >
              <Users className="h-3.5 w-3.5" />
              Org Chart
            </Link>
            <Link
              href="/content?new=1"
              className="inline-flex items-center rounded-lg border border-[var(--ice-border)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--ice-surface)]"
            >
              + New Content
            </Link>
            {canCreateInvoice && (
              <Link
                href="/finance"
                className="inline-flex items-center rounded-lg border border-[var(--ice-border)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--ice-surface)]"
              >
                Finance
              </Link>
            )}
            <Link
              href="/brands"
              className="inline-flex items-center rounded-lg bg-[var(--wine)] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[var(--wine-hover)]"
            >
              Brands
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
