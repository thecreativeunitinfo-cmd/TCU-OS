import { AppError } from "@/lib/api/response";
import type { ApprovalReviewType, ApprovalStatus, ContentWorkflowStatus } from "@/types/domain";

export function validateApprovalDecision(params: {
  currentStatus: ApprovalStatus;
  decision: ApprovalStatus;
  feedback?: string;
}): void {
  if (params.currentStatus !== "PENDING") {
    throw new AppError(
      409,
      "CONFLICT",
      `Approval has already been decided (${params.currentStatus}). Submit a new revision instead.`,
    );
  }

  if (params.decision === "PENDING") {
    throw new AppError(422, "VALIDATION_ERROR", "Decision cannot remain PENDING.");
  }

  if (
    (params.decision === "REVISION_REQUIRED" || params.decision === "REJECTED") &&
    !params.feedback?.trim()
  ) {
    throw new AppError(
      422,
      "VALIDATION_ERROR",
      "Specific feedback is required when requesting a revision or rejecting.",
    );
  }
}

/**
 * Computes the next content workflow status when an approval decision is recorded.
 */
export function resolveContentStatusAfterApproval(params: {
  currentContentStatus: ContentWorkflowStatus;
  reviewType: ApprovalReviewType;
  decision: Exclude<ApprovalStatus, "PENDING">;
}): ContentWorkflowStatus {
  if (params.decision === "REVISION_REQUIRED" || params.decision === "REJECTED") {
    if (
      params.currentContentStatus === "PUBLISHED" ||
      params.currentContentStatus === "CANCELLED"
    ) {
      return params.currentContentStatus;
    }
    return "IN_PRODUCTION";
  }

  // APPROVED
  if (params.reviewType === "CLIENT") {
    if (
      params.currentContentStatus === "IN_REVIEW" ||
      params.currentContentStatus === "PLANNED" ||
      params.currentContentStatus === "IN_PRODUCTION"
    ) {
      return "APPROVED";
    }
  } else if (params.reviewType === "INTERNAL") {
    if (params.currentContentStatus === "IN_PRODUCTION") {
      return "IN_REVIEW";
    }
  }

  return params.currentContentStatus;
}
