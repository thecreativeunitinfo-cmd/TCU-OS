import { notFound } from "next/navigation";
import { ClientSharePortalClient } from "@/features/approvals/components/ClientSharePortalClient";
import { getOrgId, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { findActiveShareLink } from "@/features/approvals/services/client-share-links";
import type { ApprovalDoc, ApprovalFeedbackDoc, ContentItemDoc } from "@/types/domain";

export const dynamic = "force-dynamic";

export default async function ClientShareApprovalPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const orgId = getOrgId();

  let link;
  try {
    link = await findActiveShareLink({ orgId, rawToken: token });
  } catch {
    notFound();
  }
  if (!link) {
    notFound();
  }

  const [approvalSnap, contentSnap, feedbackSnap] = await Promise.all([
    orgSubDoc("approvals", link.approvalId, orgId).get(),
    orgSubDoc("contentItems", link.contentId, orgId).get(),
    orgCollection("approvalFeedback", orgId)
      .where("contentId", "==", link.contentId)
      .get(),
  ]);

  if (!approvalSnap.exists) {
    notFound();
  }

  const approval = approvalSnap.data() as ApprovalDoc;
  const content = contentSnap.exists ? (contentSnap.data() as ContentItemDoc) : null;
  const feedback = feedbackSnap.docs
    .map((d) => d.data() as ApprovalFeedbackDoc)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((f) => ({
      id: f.id,
      authorName: f.authorName,
      comment: f.body,
      revisionNumber: approval.revisionNumber,
      createdAt: f.createdAt,
    }));

  return (
    <ClientSharePortalClient
      token={token}
      initial={{
        brandName: approval.brandName,
        contentTitle: approval.contentTitle,
        contentType: content?.contentType ?? "OTHER",
        captionDraft: content?.caption ?? null,
        reviewType: approval.reviewType,
        status: approval.status,
        revisionNumber: approval.revisionNumber,
        finalUrl: approval.finalUrl ?? null,
        expiresAt: link.expiresAt,
        canRespond: approval.status === "PENDING" && approval.reviewType === "CLIENT",
        feedback,
      }}
    />
  );
}
