import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { getAdminDb, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import type { ApprovalDoc } from "@/types/domain";

export interface ClientShareLinkDoc {
  id: string;
  tokenHash: string;
  organizationId: string;
  approvalId: string;
  brandId: string;
  brandName: string;
  contentId: string;
  contentTitle: string;
  reviewType: ApprovalDoc["reviewType"];
  expiresAt: string;
  revokedAt?: string;
  createdByUid: string;
  createdAt: string;
}

export function hashShareToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export async function createClientShareLink(params: {
  orgId: string;
  approval: ApprovalDoc;
  createdByUid: string;
  expiresInDays?: number;
}): Promise<{ token: string; path: string; expiresAt: string }> {
  const token = randomBytes(24).toString("base64url");
  const tokenHash = hashShareToken(token);
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + (params.expiresInDays ?? 14) * 86_400_000,
  ).toISOString();

  const doc: ClientShareLinkDoc = {
    id: tokenHash,
    tokenHash,
    organizationId: params.orgId,
    approvalId: params.approval.id,
    brandId: params.approval.brandId,
    brandName: params.approval.brandName,
    contentId: params.approval.contentId,
    contentTitle: params.approval.contentTitle,
    reviewType: params.approval.reviewType,
    expiresAt,
    createdByUid: params.createdByUid,
    createdAt: now.toISOString(),
  };

  await orgSubDoc("clientShareLinks", tokenHash, params.orgId).set(doc);

  return {
    token,
    path: `/share/approvals/${token}`,
    expiresAt,
  };
}

export async function revokeApprovalShareLinks(params: {
  orgId: string;
  approvalId: string;
}): Promise<number> {
  const snap = await orgCollection("clientShareLinks", params.orgId)
    .where("approvalId", "==", params.approvalId)
    .get();

  if (snap.empty) return 0;
  const nowIso = new Date().toISOString();
  const batch = getAdminDb().batch();
  let count = 0;
  for (const doc of snap.docs) {
    const data = doc.data() as ClientShareLinkDoc;
    if (!data.revokedAt) {
      batch.update(doc.ref, { revokedAt: nowIso });
      count += 1;
    }
  }
  if (count > 0) await batch.commit();
  return count;
}

export async function findActiveShareLink(params: {
  orgId: string;
  rawToken: string;
}): Promise<ClientShareLinkDoc | null> {
  const tokenHash = hashShareToken(params.rawToken);
  const snap = await orgSubDoc("clientShareLinks", tokenHash, params.orgId).get();
  if (!snap.exists) return null;

  const data = snap.data() as ClientShareLinkDoc;
  if (data.revokedAt) return null;
  if (Date.parse(data.expiresAt) < Date.now()) return null;
  return data;
}
