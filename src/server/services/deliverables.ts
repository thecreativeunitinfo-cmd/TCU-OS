import {
  CONTENT_TYPES,
  type ContentItemDoc,
  type ContentType,
  type DeliverableCountingRule,
  type DeliverablePlanDoc,
  type PublicationDoc,
} from "@/types/domain";

export interface DeliverableTypeProgress {
  contentType: ContentType;
  target: number;
  countingRule: DeliverableCountingRule;
  planned: number;
  inProduction: number;
  inReview: number;
  approved: number;
  delivered: number;
  remaining: number;
  completionPercent: number;
}

export interface DeliverablePlanProgressSummary {
  planId: string;
  brandId: string;
  periodStart: string;
  periodEnd: string;
  items: DeliverableTypeProgress[];
  totalTarget: number;
  totalDelivered: number;
  totalRemaining: number;
  overallCompletionPercent: number;
  atRisk: boolean;
}

function isContentInPlanPeriod(item: ContentItemDoc, plan: DeliverablePlanDoc): boolean {
  if (item.archivedAt || item.workflowStatus === "CANCELLED") {
    return false;
  }
  const effectiveDate = item.targetPublishDate || item.plannedDate;
  if (!effectiveDate) {
    return false;
  }
  return effectiveDate >= plan.periodStart && effectiveDate <= plan.periodEnd;
}

/**
 * Calculates target vs delivered deliverable progress using WORKFLOWS.md §7 rules:
 * - Cancelled or archived items never count.
 * - CREATIVE rule: 1 creative content item counts at most 1 time when it has >=1 PUBLISHED
 *   publication or an authorized manualDeliveryException.delivered === true.
 * - PER_PLATFORM rule: each PUBLISHED publication counts once (or 1 if manual exception).
 * - Zero target safely yields 0% completion (no division-by-zero).
 */
export function calculateDeliverableProgress(params: {
  plan: DeliverablePlanDoc;
  contentItems: ContentItemDoc[];
  publications: PublicationDoc[];
  referenceDateIso?: string;
}): DeliverablePlanProgressSummary {
  const { plan, contentItems, publications, referenceDateIso } = params;

  const publishedByContentId = new Map<string, number>();
  for (const pub of publications) {
    if (pub.status === "PUBLISHED") {
      publishedByContentId.set(pub.contentId, (publishedByContentId.get(pub.contentId) ?? 0) + 1);
    }
  }

  const periodContent = contentItems.filter(
    (item) => item.brandId === plan.brandId && isContentInPlanPeriod(item, plan),
  );

  const items: DeliverableTypeProgress[] = [];

  for (const contentType of CONTENT_TYPES) {
    const rule = plan.targets[contentType];
    const typeContent = periodContent.filter((c) => c.contentType === contentType);
    if (!rule && typeContent.length === 0) {
      continue;
    }

    const target = rule?.targetCount ?? 0;
    const countingRule: DeliverableCountingRule = rule?.countingRule ?? "CREATIVE";

    let planned = 0;
    let inProduction = 0;
    let inReview = 0;
    let approved = 0;
    let delivered = 0;

    for (const item of typeContent) {
      switch (item.workflowStatus) {
        case "BACKLOG":
        case "PLANNED":
          planned += 1;
          break;
        case "IN_PRODUCTION":
          inProduction += 1;
          break;
        case "IN_REVIEW":
          inReview += 1;
          break;
        case "APPROVED":
        case "READY_TO_PUBLISH":
          approved += 1;
          break;
        default:
          break;
      }

      const publishedCount = publishedByContentId.get(item.id) ?? 0;
      const hasManualException = item.manualDeliveryException?.delivered === true;

      if (countingRule === "PER_PLATFORM") {
        if (publishedCount > 0) {
          delivered += publishedCount;
        } else if (hasManualException) {
          delivered += 1;
        }
      } else {
        if (publishedCount > 0 || hasManualException || item.workflowStatus === "PUBLISHED") {
          delivered += 1;
        }
      }
    }

    const remaining = Math.max(0, target - delivered);
    const completionPercent =
      target > 0 ? Math.min(100, Math.round((delivered / target) * 1000) / 10) : 0;

    items.push({
      contentType,
      target,
      countingRule,
      planned,
      inProduction,
      inReview,
      approved,
      delivered,
      remaining,
      completionPercent,
    });
  }

  const totalTarget = items.reduce((sum, i) => sum + i.target, 0);
  const totalDelivered = items.reduce((sum, i) => sum + i.delivered, 0);
  const totalRemaining = Math.max(0, totalTarget - totalDelivered);
  const overallCompletionPercent =
    totalTarget > 0 ? Math.min(100, Math.round((totalDelivered / totalTarget) * 1000) / 10) : 0;

  // Pacing warning: if >=75% of the billing period has elapsed and <50% of target is delivered.
  let atRisk = false;
  if (totalTarget > 0 && totalRemaining > 0 && referenceDateIso) {
    const startMs = Date.parse(plan.periodStart);
    const endMs = Date.parse(plan.periodEnd);
    const refMs = Date.parse(referenceDateIso);
    if (endMs > startMs && refMs >= startMs) {
      const elapsedRatio = Math.min(1, (refMs - startMs) / (endMs - startMs));
      const deliveredRatio = totalDelivered / totalTarget;
      if (elapsedRatio >= 0.75 && deliveredRatio < 0.5) {
        atRisk = true;
      }
    }
  }

  return {
    planId: plan.id,
    brandId: plan.brandId,
    periodStart: plan.periodStart,
    periodEnd: plan.periodEnd,
    items,
    totalTarget,
    totalDelivered,
    totalRemaining,
    overallCompletionPercent,
    atRisk,
  };
}
