import type { ContentWorkflowStatus } from "@/types/domain";

/**
 * Valid content workflow transitions aligned with docs/.../WORKFLOWS.md §3.
 */
export const ALLOWED_CONTENT_TRANSITIONS: Record<
  ContentWorkflowStatus,
  readonly ContentWorkflowStatus[]
> = {
  BACKLOG: ["PLANNED", "IN_PRODUCTION", "CANCELLED"],
  PLANNED: ["BACKLOG", "IN_PRODUCTION", "CANCELLED"],
  IN_PRODUCTION: ["PLANNED", "IN_REVIEW", "CANCELLED"],
  IN_REVIEW: ["IN_PRODUCTION", "APPROVED", "CANCELLED"],
  APPROVED: ["IN_REVIEW", "READY_TO_PUBLISH", "CANCELLED"],
  READY_TO_PUBLISH: ["APPROVED", "PUBLISHED", "CANCELLED"],
  PUBLISHED: [],
  CANCELLED: ["BACKLOG"],
};

export function getAllowedNextStatuses(
  current: ContentWorkflowStatus,
): readonly ContentWorkflowStatus[] {
  return ALLOWED_CONTENT_TRANSITIONS[current] ?? [];
}
