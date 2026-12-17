import "server-only";

import { randomUUID } from "crypto";
import type { Transaction } from "firebase-admin/firestore";
import { getOrgId, orgCollection } from "@/server/firebase-admin/admin";
import type { AuditEventDoc } from "@/types/domain";

export interface RecordAuditParams {
  actorUserId: string;
  entityType: string;
  entityId: string;
  action: string;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  correlationId?: string;
  orgId?: string;
  transaction?: Transaction;
}

/**
 * Writes an immutable append-only audit event under organizations/{orgId}/auditEvents.
 */
export async function recordAuditEvent(params: RecordAuditParams): Promise<AuditEventDoc> {
  const orgId = params.orgId ?? getOrgId();
  const docRef = orgCollection("auditEvents", orgId).doc();
  const nowIso = new Date().toISOString();

  const event: AuditEventDoc = {
    id: docRef.id,
    organizationId: orgId,
    actorUserId: params.actorUserId,
    entityType: params.entityType,
    entityId: params.entityId,
    action: params.action,
    correlationId: params.correlationId ?? randomUUID(),
    before: params.before ?? null,
    after: params.after ?? null,
    createdAt: nowIso,
  };

  if (params.transaction) {
    params.transaction.set(docRef, event);
  } else {
    await docRef.set(event);
  }

  return event;
}
