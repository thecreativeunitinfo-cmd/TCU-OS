import { formatDateTimeInZone, getTodayIsoDate } from "@/lib/dates/ist";
import { isInvoicePastDue } from "@/features/finance/services/finance";
import {
  DEFAULT_TIMEZONE,
  type CommunicationDoc,
  type InvoiceDoc,
  type MemberDoc,
  type NotificationType,
  type ProductionTaskDoc,
  type ShootDoc,
} from "@/types/domain";

export interface NotificationDraft {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  entityType?: string;
  entityId?: string;
  brandId?: string;
  brandName?: string;
  linkHref?: string;
  dedupeKey: string;
}

export interface DailyDigestPlan {
  dateKey: string;
  overdueTasksCount: number;
  dueFollowupsCount: number;
  upcomingShootsCount: number;
  overdueInvoicesDetected: number;
  invoiceIdsToMarkOverdue: string[];
  notifications: NotificationDraft[];
}

function getTargetTimestampMs(iso: string | undefined): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
}

function getEndOfIstDayMs(dateKey: string): number {
  const ms = Date.parse(`${dateKey}T23:59:59.999+05:30`);
  return Number.isNaN(ms) ? Date.now() : ms;
}

export function buildDailyDigestPlan(params: {
  dateKey?: string;
  timeZone?: string;
  now?: Date;
  members: MemberDoc[];
  tasks: ProductionTaskDoc[];
  shoots: ShootDoc[];
  communications: CommunicationDoc[];
  invoices: InvoiceDoc[];
  brandManagers?: Record<string, string | undefined>;
}): DailyDigestPlan {
  const now = params.now ?? new Date();
  const timeZone = params.timeZone ?? DEFAULT_TIMEZONE;
  const dateKey = params.dateKey ?? getTodayIsoDate(timeZone, now);
  const nowMs = now.getTime();
  const next24hMs = nowMs + 24 * 60 * 60 * 1000;
  const endOfDayMs = getEndOfIstDayMs(dateKey);

  const activeMembers = params.members.filter((m) => m.isActive);
  const activeMemberIds = new Set(activeMembers.map((m) => m.uid));
  const opsLeadIds = activeMembers
    .filter((m) => m.role === "OWNER" || m.role === "ADMIN" || m.role === "OPS_MANAGER")
    .map((m) => m.uid);
  const financeLeadIds = activeMembers
    .filter((m) => m.role === "OWNER" || m.role === "ADMIN" || m.role === "FINANCE")
    .map((m) => m.uid);

  const notifications: NotificationDraft[] = [];

  // 1. Overdue production tasks grouped per assignee
  const overdueTasks = params.tasks.filter((task) => {
    if (task.status === "COMPLETED") return false;
    const dueMs = getTargetTimestampMs(task.dueAt);
    return dueMs !== null && dueMs < nowMs;
  });

  const overdueByAssignee = new Map<string, ProductionTaskDoc[]>();
  for (const task of overdueTasks) {
    if (!task.assigneeId || !activeMemberIds.has(task.assigneeId)) continue;
    const list = overdueByAssignee.get(task.assigneeId) ?? [];
    list.push(task);
    overdueByAssignee.set(task.assigneeId, list);
  }

  for (const [userId, userTasks] of overdueByAssignee.entries()) {
    const sample = userTasks[0];
    if (!sample) continue;
    const brandPrefix = sample.brandName ? `${sample.brandName}: ` : "";
    const message =
      userTasks.length === 1
        ? `${brandPrefix}${sample.title} is overdue.`
        : `${userTasks.length} tasks assigned to you are overdue (including ${brandPrefix}${sample.title}).`;

    notifications.push({
      userId,
      type: "DAILY_DIGEST",
      title: `Overdue Tasks (${userTasks.length})`,
      message,
      entityType: userTasks.length === 1 ? "productionTask" : "digest",
      entityId: userTasks.length === 1 ? sample.id : dateKey,
      brandId: userTasks.length === 1 ? sample.brandId : undefined,
      brandName: userTasks.length === 1 ? sample.brandName : undefined,
      linkHref: "/tasks",
      dedupeKey: `${dateKey}_OVERDUE_TASKS_${userId}`,
    });
  }

  // 2. Due / overdue client communication follow-ups (up to end of IST day)
  const dueFollowups = params.communications.filter((comm) => {
    if (comm.status === "RESOLVED") return false;
    const followMs = getTargetTimestampMs(comm.followUpAt);
    return followMs !== null && followMs <= endOfDayMs;
  });

  const followupsByUser = new Map<string, CommunicationDoc[]>();
  for (const comm of dueFollowups) {
    const recipients = new Set<string>();
    const managerId = params.brandManagers?.[comm.brandId];
    if (managerId && activeMemberIds.has(managerId)) recipients.add(managerId);
    if (comm.createdById && activeMemberIds.has(comm.createdById)) recipients.add(comm.createdById);
    if (recipients.size === 0) {
      for (const leadId of opsLeadIds) recipients.add(leadId);
    }

    for (const userId of recipients) {
      const list = followupsByUser.get(userId) ?? [];
      list.push(comm);
      followupsByUser.set(userId, list);
    }
  }

  for (const [userId, items] of followupsByUser.entries()) {
    const first = items[0];
    if (!first) continue;
    const snippet = first.summary.length > 90 ? `${first.summary.slice(0, 87)}...` : first.summary;
    notifications.push({
      userId,
      type: "FOLLOWUP_DUE",
      title: `Client Follow-ups Due (${items.length})`,
      message:
        items.length === 1
          ? `${first.brandName}: Follow up — "${snippet}"`
          : `${items.length} brand follow-ups are due today (starting with ${first.brandName}: ${snippet}).`,
      entityType: items.length === 1 ? "communication" : "digest",
      entityId: items.length === 1 ? first.id : dateKey,
      brandId: items.length === 1 ? first.brandId : undefined,
      brandName: items.length === 1 ? first.brandName : undefined,
      linkHref: "/brands/communications",
      dedupeKey: `${dateKey}_FOLLOWUPS_${userId}`,
    });
  }

  // 3. Upcoming shoots in next 24h
  const upcomingShoots = params.shoots.filter((shoot) => {
    if (shoot.status !== "PLANNED" && shoot.status !== "SCHEDULED") return false;
    const shootMs = getTargetTimestampMs(shoot.startsAt);
    return shootMs !== null && shootMs >= nowMs && shootMs <= next24hMs;
  });

  const shootsByUser = new Map<string, ShootDoc[]>();
  for (const shoot of upcomingShoots) {
    const recipients = new Set<string>();
    for (const crewMember of shoot.crew ?? []) {
      if (activeMemberIds.has(crewMember.uid)) recipients.add(crewMember.uid);
    }
    const managerId = params.brandManagers?.[shoot.brandId];
    if (managerId && activeMemberIds.has(managerId)) recipients.add(managerId);
    if (recipients.size === 0) {
      for (const leadId of opsLeadIds) recipients.add(leadId);
    }

    for (const userId of recipients) {
      const list = shootsByUser.get(userId) ?? [];
      list.push(shoot);
      shootsByUser.set(userId, list);
    }
  }

  for (const [userId, items] of shootsByUser.entries()) {
    const first = items[0];
    if (!first) continue;
    const formatted = formatDateTimeInZone(first.startsAt, timeZone, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
    notifications.push({
      userId,
      type: "SHOOT_ASSIGNED",
      title: `Upcoming Shoot${items.length > 1 ? `s (${items.length})` : ""}`,
      message:
        items.length === 1
          ? `${first.brandName}: "${first.title}" starts ${formatted} (${first.location}).`
          : `${items.length} shoots scheduled within 24h (next: ${first.brandName} at ${formatted}).`,
      entityType: items.length === 1 ? "shoot" : "digest",
      entityId: items.length === 1 ? first.id : dateKey,
      brandId: items.length === 1 ? first.brandId : undefined,
      brandName: items.length === 1 ? first.brandName : undefined,
      linkHref: "/production/shoots",
      dedupeKey: `${dateKey}_UPCOMING_SHOOTS_${userId}`,
    });
  }

  // 4. Past-due invoices -> status transitions + finance notifications
  const overdueInvoices = params.invoices.filter((inv) => isInvoicePastDue(inv, now));
  const invoiceIdsToMarkOverdue = overdueInvoices
    .filter((inv) => inv.status === "ISSUED" || inv.status === "PARTIALLY_PAID")
    .map((inv) => inv.id);

  const firstOverdue = overdueInvoices[0];
  if (firstOverdue) {
    for (const userId of financeLeadIds) {
      notifications.push({
        userId,
        type: "INVOICE_OVERDUE",
        title: `Overdue Invoices (${overdueInvoices.length})`,
        message:
          overdueInvoices.length === 1
            ? `${firstOverdue.brandName} invoice ${firstOverdue.invoiceNumber} is past due.`
            : `${overdueInvoices.length} invoices are past due (including ${firstOverdue.brandName} ${firstOverdue.invoiceNumber}).`,
        entityType: overdueInvoices.length === 1 ? "invoice" : "digest",
        entityId: overdueInvoices.length === 1 ? firstOverdue.id : dateKey,
        brandId: overdueInvoices.length === 1 ? firstOverdue.brandId : undefined,
        brandName: overdueInvoices.length === 1 ? firstOverdue.brandName : undefined,
        linkHref: overdueInvoices.length === 1 ? `/finance/invoices/${firstOverdue.id}` : "/finance",
        dedupeKey: `${dateKey}_OVERDUE_INVOICES_${userId}`,
      });
    }
  }

  // 5. Agency-wide summary digest for OPS/ADMIN/OWNER leads when any alert counts > 0
  if (
    overdueTasks.length > 0 ||
    dueFollowups.length > 0 ||
    upcomingShoots.length > 0 ||
    overdueInvoices.length > 0
  ) {
    for (const userId of opsLeadIds) {
      notifications.push({
        userId,
        type: "DAILY_DIGEST",
        title: `Daily Ops Digest · ${dateKey}`,
        message: `${overdueTasks.length} overdue task(s), ${dueFollowups.length} follow-up(s), ${upcomingShoots.length} shoot(s) in 24h, ${overdueInvoices.length} overdue invoice(s).`,
        entityType: "digest",
        entityId: dateKey,
        linkHref: "/overview",
        dedupeKey: `${dateKey}_OPS_SUMMARY_${userId}`,
      });
    }
  }

  return {
    dateKey,
    overdueTasksCount: overdueTasks.length,
    dueFollowupsCount: dueFollowups.length,
    upcomingShootsCount: upcomingShoots.length,
    overdueInvoicesDetected: overdueInvoices.length,
    invoiceIdsToMarkOverdue,
    notifications,
  };
}
