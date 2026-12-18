import { AppError } from "@/lib/api/response";
import { getAllowedNextStatuses } from "@/lib/workflow/content-transitions";
import type { ContentWorkflowStatus } from "@/types/domain";

export { ALLOWED_CONTENT_TRANSITIONS, getAllowedNextStatuses } from "@/lib/workflow/content-transitions";

export function assertContentStatusTransition(params: {
  from: ContentWorkflowStatus;
  to: ContentWorkflowStatus;
  cancellationReason?: string;
}): void {
  if (params.from === params.to) {
    return;
  }

  const allowed = getAllowedNextStatuses(params.from);
  if (!allowed.includes(params.to)) {
    throw new AppError(
      409,
      "CONFLICT",
      `Invalid workflow transition from ${params.from} to ${params.to}.`,
    );
  }

  if (params.to === "CANCELLED" && !params.cancellationReason?.trim()) {
    throw new AppError(
      422,
      "VALIDATION_ERROR",
      "Cancelling a content item requires a cancellationReason.",
    );
  }
}
