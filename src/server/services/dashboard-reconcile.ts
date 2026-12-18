import "server-only";
import { getTodayIsoDate } from "@/lib/dates/ist";
import { getAdminDb, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { computeAgencyAndBrandStats } from "@/server/services/dashboard-summary";
import type {
  ApprovalDoc,
  BrandDoc,
  CommunicationDoc,
  ContentItemDoc,
  ProductionTaskDoc,
  PublicationDoc,
  ShootDoc,
} from "@/types/domain";

export async function reconcileDashboardReadModels(params: {
  orgId: string;
  periodKey?: string;
}) {
  const periodKey = params.periodKey ?? getTodayIsoDate().slice(0, 7);
  const orgId = params.orgId;

  const [brandSnap, contentSnap, shootSnap, taskSnap, approvalSnap, pubSnap, commSnap] =
    await Promise.all([
      orgCollection("brands", orgId).get(),
      orgCollection("contentItems", orgId).get(),
      orgCollection("shoots", orgId).get(),
      orgCollection("productionTasks", orgId).get(),
      orgCollection("approvals", orgId).get(),
      orgCollection("publications", orgId).get(),
      orgCollection("communications", orgId).get(),
    ]);

  const { agencySummary, brandStats } = computeAgencyAndBrandStats({
    orgId,
    periodKey,
    brands: brandSnap.docs.map((d) => d.data() as BrandDoc),
    contentItems: contentSnap.docs.map((d) => d.data() as ContentItemDoc),
    shoots: shootSnap.docs.map((d) => d.data() as ShootDoc),
    tasks: taskSnap.docs.map((d) => d.data() as ProductionTaskDoc),
    approvals: approvalSnap.docs.map((d) => d.data() as ApprovalDoc),
    publications: pubSnap.docs.map((d) => d.data() as PublicationDoc),
    communications: commSnap.docs.map((d) => d.data() as CommunicationDoc),
  });

  const db = getAdminDb();
  const batch = db.batch();
  batch.set(orgSubDoc("dashboardSummaries", agencySummary.id, orgId), agencySummary);
  for (const stat of brandStats) {
    batch.set(orgSubDoc("monthlyBrandStats", stat.id, orgId), stat);
  }
  await batch.commit();

  return { agencySummary, brandStatsCount: brandStats.length };
}
