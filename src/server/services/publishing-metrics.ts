import { AppError } from "@/lib/api/response";
import type {
  PublicationMetricDoc,
  PublicationMetricSnapshot,
  PublicationStatus,
} from "@/types/domain";

/**
 * Explicit TCU internal engagement rate calculation per ANALYTICS_REPORTING.md §5:
 *   engagementRate = (likes + comments + shares + saves) / reach * 100
 * Returns null whenever reach is missing or <= 0 (never divides by zero).
 */
export function calculateEngagementRate(params: {
  reach?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  saves?: number;
}): number | null {
  const { reach, likes = 0, comments = 0, shares = 0, saves = 0 } = params;
  if (reach === undefined || reach <= 0) {
    return null;
  }
  const interactions = Math.max(0, likes) + Math.max(0, comments) + Math.max(0, shares) + Math.max(0, saves);
  return Math.round(((interactions / reach) * 100) * 100) / 100;
}

/**
 * Enforces DATABASE_SCHEMA.md §5 invariants:
 * - SCHEDULED requires scheduledAt
 * - PUBLISHED requires publishedAt and postUrl
 */
export function validatePublicationState(params: {
  status: PublicationStatus;
  scheduledAt?: string;
  publishedAt?: string;
  postUrl?: string;
}): void {
  if (params.status === "SCHEDULED" && !params.scheduledAt?.trim()) {
    throw new AppError(
      422,
      "VALIDATION_ERROR",
      "A SCHEDULED publication requires a scheduledAt timestamp.",
    );
  }
  if (params.status === "PUBLISHED") {
    if (!params.publishedAt?.trim() || !params.postUrl?.trim()) {
      throw new AppError(
        422,
        "VALIDATION_ERROR",
        "A PUBLISHED publication requires both publishedAt and postUrl.",
      );
    }
  }
}

export function buildLatestMetricsSnapshot(
  metric: Pick<
    PublicationMetricDoc,
    "capturedAt" | "reach" | "views" | "likes" | "comments" | "shares" | "saves" | "storyFrames"
  >,
): PublicationMetricSnapshot {
  const engagementRate = calculateEngagementRate({
    reach: metric.reach,
    likes: metric.likes,
    comments: metric.comments,
    shares: metric.shares,
    saves: metric.saves,
  });

  return {
    capturedAt: metric.capturedAt,
    ...(metric.reach !== undefined ? { reach: metric.reach } : {}),
    ...(metric.views !== undefined ? { views: metric.views } : {}),
    ...(metric.likes !== undefined ? { likes: metric.likes } : {}),
    ...(metric.comments !== undefined ? { comments: metric.comments } : {}),
    ...(metric.shares !== undefined ? { shares: metric.shares } : {}),
    ...(metric.saves !== undefined ? { saves: metric.saves } : {}),
    ...(metric.storyFrames !== undefined ? { storyFrames: metric.storyFrames } : {}),
    engagementRate,
  };
}
