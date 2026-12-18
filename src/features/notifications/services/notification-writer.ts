import "server-only";
import { getTodayIsoDate } from "@/lib/dates/ist";
import { getAdminDb, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { recordAuditEvent } from "@/server/services/audit";
import { buildDailyDigestPlan, type NotificationDraft } from "@/features/notifications/services/daily-digest";
import { reconcileDashboardReadModels } from "@/server/services/dashboard-reconcile";
import {
  DEFAULT_ORG_ID,
  DEFAULT_TIMEZONE,
  type BrandDoc,
  type CommunicationDoc,
  type InvoiceDoc,
  type JobRunDoc,
  type MemberDoc,
  type NotificationDoc,
  type ProductionTaskDoc,
  type ShootDoc,
} from "@/types/domain";

function sanitizeDocId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
}

function buildNotificationPayload(
  id: string,
  orgId: string,
  draft: NotificationDraft,
  createdAt: string,
): NotificationDoc {
  const doc: NotificationDoc = {
    id,
    organizationId: orgId,
    userId: draft.userId,
    type: draft.type,
    title: draft.title,
    message: draft.message,
    dedupeKey: draft.dedupeKey,
    readAt: null,
    createdAt,
  };
  if (draft.entityType) doc.entityType = draft.entityType;
  if (draft.entityId) doc.entityId = draft.entityId;
  if (draft.brandId) doc.brandId = draft.brandId;
  if (draft.brandName) doc.brandName = draft.brandName;
  if (draft.linkHref) doc.linkHref = draft.linkHref;
  return doc;
}

/**
 * Persists notifications idempotently using deterministic doc IDs derived from `dedupeKey`.
 * Never writes `undefined` properties to Firestore.
 */
export async function createNotifications(
  drafts: NotificationDraft[],
  orgId = DEFAULT_ORG_ID,
): Promise<{ createdCount: number }> {
  if (drafts.length === 0) return { createdCount: 0 };
  const db = getAdminDb();
  const nowIso = new Date().toISOString();

  const uniqueMap = new Map<string, NotificationDraft>();
  for (const draft of drafts) {
    if (!draft.userId) continue;
    uniqueMap.set(`${draft.userId}__${draft.dedupeKey}`, draft);
  }
  const uniqueDrafts = Array.from(uniqueMap.values());
  if (uniqueDrafts.length === 0) return { createdCount: 0 };

  let createdCount = 0;
  for (let i = 0; i < uniqueDrafts.length; i += 400) {
    const chunk = uniqueDrafts.slice(i, i + 400);
    const batch = db.batch();
    let batchOps = 0;

    for (const draft of chunk) {
      const docId = sanitizeDocId(draft.dedupeKey);
      const ref = orgSubDoc("notifications", docId, orgId);
      const existing = await ref.get();
      if (existing.exists) continue;
      const payload = buildNotificationPayload(docId, orgId, draft, nowIso);
      batch.set(ref, payload);
      batchOps += 1;
    }

    if (batchOps > 0) {
      await batch.commit();
      createdCount += batchOps;
    }
  }

  return { createdCount };
}

/**
 * Best-effort notification emitter for route handlers so secondary alerts never break core CRUD mutations.
 */
export async function emitNotificationsSafe(
  drafts: NotificationDraft[],
  orgId = DEFAULT_ORG_ID,
): Promise<void> {
  try {
    await createNotifications(drafts, orgId);
  } catch (err) {
    console.warn("Non-fatal notification emit error:", err);
  }
}

export async function runDailyDigestJob(params: {
  orgId?: string;
  dateKey?: string;
  actorUserId: string;
  force?: boolean;
}): Promise<{
  skipped: boolean;
  reason?: string;
  jobRun: JobRunDoc;
}> {
  const orgId = params.orgId ?? DEFAULT_ORG_ID;
  const now = new Date();
  const dateKey = params.dateKey ?? getTodayIsoDate(DEFAULT_TIMEZONE, now);
  const jobRunId = `daily-digest_${dateKey}`;
  const jobRef = orgSubDoc("jobRuns", jobRunId, orgId);
  const db = getAdminDb();

  const existingResult = await db.runTransaction(async (tx) => {
    const snap = await tx.get(jobRef);
    const existing = snap.exists ? (snap.data() as JobRunDoc) : null;
    if (existing && existing.status === "COMPLETED" && !params.force) {
      return { alreadyCompleted: true as const, existing };
    }

    const startedIso = new Date().toISOString();
    const initialRun: JobRunDoc = {
      id: jobRunId,
      organizationId: orgId,
      jobName: "daily-digest",
      dateKey,
      status: "STARTED",
      triggeredBy: params.actorUserId,
      summary: {
        overdueTasksCount: 0,
        dueFollowupsCount: 0,
        upcomingShootsCount: 0,
        overdueInvoicesDetected: 0,
        invoicesTransitionedOverdue: 0,
        notificationsCreated: 0,
      },
      startedAt: startedIso,
      createdAt: existing?.createdAt ?? startedIso,
      updatedAt: startedIso,
    };

    tx.set(jobRef, initialRun);
    return { alreadyCompleted: false as const, initialRun };
  });

  if (existingResult.alreadyCompleted) {
    return {
      skipped: true,
      reason: "already_completed",
      jobRun: existingResult.existing,
    };
  }

  try {
    const [membersSnap, brandsSnap, tasksSnap, shootsSnap, commsSnap, invoicesSnap] =
      await Promise.all([
        orgCollection("members", orgId).get(),
        orgCollection("brands", orgId).get(),
        orgCollection("productionTasks", orgId).get(),
        orgCollection("shoots", orgId).get(),
        orgCollection("communications", orgId).get(),
        orgCollection("invoices", orgId).get(),
      ]);

    const members = membersSnap.docs.map((d) => d.data() as MemberDoc);
    const brands = brandsSnap.docs.map((d) => d.data() as BrandDoc);
    const tasks = tasksSnap.docs.map((d) => d.data() as ProductionTaskDoc);
    const shoots = shootsSnap.docs.map((d) => d.data() as ShootDoc);
    const communications = commsSnap.docs.map((d) => d.data() as CommunicationDoc);
    const invoices = invoicesSnap.docs.map((d) => d.data() as InvoiceDoc);

    const brandManagers: Record<string, string | undefined> = {};
    for (const brand of brands) {
      brandManagers[brand.id] = brand.accountManagerId;
    }

    const plan = buildDailyDigestPlan({
      dateKey,
      timeZone: DEFAULT_TIMEZONE,
      now,
      members,
      tasks,
      shoots,
      communications,
      invoices,
      brandManagers,
    });

    let invoicesTransitionedOverdue = 0;
    const nowIso = new Date().toISOString();
    for (const invoiceId of plan.invoiceIdsToMarkOverdue) {
      const invoiceRef = orgSubDoc("invoices", invoiceId, orgId);
      const updated = await db.runTransaction(async (tx) => {
        const snap = await tx.get(invoiceRef);
        if (!snap.exists) return false;
        const current = snap.data() as InvoiceDoc;
        if (current.status !== "ISSUED" && current.status !== "PARTIALLY_PAID") return false;
        if (current.outstandingPaise <= 0) return false;

        tx.update(invoiceRef, {
          status: "OVERDUE",
          updatedAt: nowIso,
        });

        await recordAuditEvent({
          actorUserId: params.actorUserId,
          entityType: "invoice",
          entityId: invoiceId,
          action: "INVOICE_MARKED_OVERDUE",
          before: { status: current.status },
          after: { status: "OVERDUE", dateKey },
          orgId,
          transaction: tx,
        });
        return true;
      });
      if (updated) invoicesTransitionedOverdue += 1;
    }

    const { createdCount } = await createNotifications(plan.notifications, orgId);

    await reconcileDashboardReadModels({
      orgId,
      periodKey: dateKey.slice(0, 7),
    });

    const completedAt = new Date().toISOString();
    const completedRun: JobRunDoc = {
      ...existingResult.initialRun,
      status: "COMPLETED",
      summary: {
        overdueTasksCount: plan.overdueTasksCount,
        dueFollowupsCount: plan.dueFollowupsCount,
        upcomingShootsCount: plan.upcomingShootsCount,
        overdueInvoicesDetected: plan.overdueInvoicesDetected,
        invoicesTransitionedOverdue,
        notificationsCreated: createdCount,
      },
      completedAt,
      updatedAt: completedAt,
    };

    await jobRef.set(completedRun);
    await recordAuditEvent({
      actorUserId: params.actorUserId,
      entityType: "jobRun",
      entityId: jobRunId,
      action: "DAILY_DIGEST_JOB_RUN",
      after: completedRun.summary,
      orgId,
    });

    return { skipped: false, jobRun: completedRun };
  } catch (err) {
    const failedAt = new Date().toISOString();
    const message = err instanceof Error ? err.message : "Daily digest job failed.";
    await jobRef.update({
      status: "FAILED",
      errorMessage: message,
      updatedAt: failedAt,
    });
    throw err;
  }
}
