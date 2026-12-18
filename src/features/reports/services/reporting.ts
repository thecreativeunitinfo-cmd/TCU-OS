import { getTodayIsoDate } from "@/lib/dates/ist";
import { calculateDeliverableProgress } from "@/features/brands/services/deliverables";
import { calculateEngagementRate } from "@/features/publishing/services/publishing-metrics";
import type {
  BrandDoc,
  ContentItemDoc,
  ContentType,
  DeliverablePlanDoc,
  Platform,
  PublicationDoc,
} from "@/types/domain";

export interface DeliverableReportRow {
  brandId: string;
  brandCode: string;
  brandName: string;
  periodStart: string;
  periodEnd: string;
  contentType: ContentType;
  countingRule: string;
  target: number;
  planned: number;
  inProduction: number;
  inReview: number;
  approved: number;
  delivered: number;
  remaining: number;
  completionPercent: number;
  atRisk: boolean;
}

export interface ContentPerformanceRow {
  publicationId: string;
  brandId: string;
  brandCode: string;
  brandName: string;
  contentId: string;
  contentTitle: string;
  platform: Platform;
  publishedAt: string;
  postUrl: string;
  reach: number | null;
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
  engagementRatePercent: number | null;
}

export function buildDeliverablesReportRows(params: {
  brands: BrandDoc[];
  plans: DeliverablePlanDoc[];
  contentItems: ContentItemDoc[];
  publications: PublicationDoc[];
  brandId?: string;
  periodKey?: string; // YYYY-MM
}): DeliverableReportRow[] {
  const brandById = new Map(params.brands.map((b) => [b.id, b]));
  const referenceDateIso = getTodayIsoDate();
  const rows: DeliverableReportRow[] = [];

  for (const plan of params.plans) {
    if (params.brandId && plan.brandId !== params.brandId) continue;
    if (params.periodKey) {
      const monthStart = `${params.periodKey}-01`;
      const monthEnd = `${params.periodKey}-31`;
      if (plan.periodEnd < monthStart || plan.periodStart > monthEnd) continue;
    }

    const brand = brandById.get(plan.brandId);
    if (!brand) continue;

    const summary = calculateDeliverableProgress({
      plan,
      contentItems: params.contentItems,
      publications: params.publications,
      referenceDateIso,
    });

    for (const item of summary.items) {
      rows.push({
        brandId: brand.id,
        brandCode: brand.brandCode,
        brandName: brand.name,
        periodStart: plan.periodStart,
        periodEnd: plan.periodEnd,
        contentType: item.contentType,
        countingRule: item.countingRule,
        target: item.target,
        planned: item.planned,
        inProduction: item.inProduction,
        inReview: item.inReview,
        approved: item.approved,
        delivered: item.delivered,
        remaining: item.remaining,
        completionPercent: item.completionPercent,
        atRisk: summary.atRisk,
      });
    }
  }

  return rows.sort(
    (a, b) => a.brandCode.localeCompare(b.brandCode) || a.contentType.localeCompare(b.contentType),
  );
}

export function buildContentPerformanceRows(params: {
  brands: BrandDoc[];
  publications: PublicationDoc[];
  brandId?: string;
  platform?: Platform;
  fromIso?: string;
  toIso?: string;
}): ContentPerformanceRow[] {
  const brandById = new Map(params.brands.map((b) => [b.id, b]));
  const rows: ContentPerformanceRow[] = [];

  for (const pub of params.publications) {
    if (pub.status !== "PUBLISHED" || !pub.publishedAt) continue;
    if (params.brandId && pub.brandId !== params.brandId) continue;
    if (params.platform && pub.platform !== params.platform) continue;
    if (params.fromIso && pub.publishedAt < params.fromIso) continue;
    if (params.toIso && pub.publishedAt > params.toIso) continue;

    const brand = brandById.get(pub.brandId);
    const m = pub.latestMetrics;
    const engagementRatePercent = m
      ? calculateEngagementRate({
          reach: m.reach,
          likes: m.likes,
          comments: m.comments,
          shares: m.shares,
          saves: m.saves,
        })
      : null;

    rows.push({
      publicationId: pub.id,
      brandId: pub.brandId,
      brandCode: brand?.brandCode ?? pub.brandId,
      brandName: pub.brandName,
      contentId: pub.contentId,
      contentTitle: pub.contentTitle,
      platform: pub.platform,
      publishedAt: pub.publishedAt,
      postUrl: pub.postUrl ?? "",
      reach: m?.reach ?? null,
      views: m?.views ?? null,
      likes: m?.likes ?? null,
      comments: m?.comments ?? null,
      shares: m?.shares ?? null,
      saves: m?.saves ?? null,
      engagementRatePercent,
    });
  }

  return rows.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

function escapeCsvCell(raw: unknown): string {
  if (raw === null || raw === undefined) return "";
  let str = String(raw);
  // Prevent CSV formula injection in spreadsheet tools
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

/**
 * Generates UTF-8 CSV (with BOM) including explicit report metadata, generatedAt timestamp,
 * and timezone per ANALYTICS_REPORTING.md §8.
 */
export function formatCsvReport(params: {
  reportTitle: string;
  headers: string[];
  rows: unknown[][];
  generatedAtDisplay: string;
  timezone: string;
}): string {
  const lines: string[] = [
    [escapeCsvCell(`Report: ${params.reportTitle}`), escapeCsvCell(`Generated: ${params.generatedAtDisplay}`), escapeCsvCell(`Timezone: ${params.timezone}`)].join(","),
    params.headers.map(escapeCsvCell).join(","),
    ...params.rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];

  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
