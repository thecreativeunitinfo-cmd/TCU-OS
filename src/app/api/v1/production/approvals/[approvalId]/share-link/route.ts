import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { requireSession } from "@/server/auth/session";
import { orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import {
  createClientShareLink,
  revokeApprovalShareLinks,
} from "@/features/approvals/services/client-share-links";
import type { ApprovalDoc } from "@/types/domain";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ approvalId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { approvalId } = await context.params;
    const snap = await orgSubDoc("approvals", approvalId, ctx.orgId).get();
    if (!snap.exists) {
      throw new AppError(404, "NOT_FOUND", `Approval ${approvalId} not found.`);
    }

    const approval = snap.data() as ApprovalDoc;
    assertPermission(ctx.member, "approvals", "update", approval.brandId);

    const created = await createClientShareLink({
      orgId: ctx.orgId,
      approval,
      createdByUid: ctx.uid,
    });

    const origin =
      process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "") ||
      req.nextUrl.origin;

    await recordAuditEvent({
      actorUserId: ctx.uid,
      entityType: "approval",
      entityId: approval.id,
      action: "CLIENT_SHARE_LINK_CREATED",
      after: { expiresAt: created.expiresAt, brandId: approval.brandId },
      orgId: ctx.orgId,
    });

    return ok(
      {
        path: created.path,
        url: `${origin}${created.path}`,
        expiresAt: created.expiresAt,
      },
      201,
    );
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ approvalId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { approvalId } = await context.params;
    const snap = await orgSubDoc("approvals", approvalId, ctx.orgId).get();
    if (!snap.exists) {
      throw new AppError(404, "NOT_FOUND", `Approval ${approvalId} not found.`);
    }

    const approval = snap.data() as ApprovalDoc;
    assertPermission(ctx.member, "approvals", "update", approval.brandId);

    const revokedCount = await revokeApprovalShareLinks({
      orgId: ctx.orgId,
      approvalId: approval.id,
    });

    await recordAuditEvent({
      actorUserId: ctx.uid,
      entityType: "approval",
      entityId: approval.id,
      action: "CLIENT_SHARE_LINKS_REVOKED",
      after: { revokedCount },
      orgId: ctx.orgId,
    });

    return ok({ revokedCount });
  } catch (err) {
    return handleApiError(err);
  }
}
