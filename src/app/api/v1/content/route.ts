import { NextRequest } from "next/server";
import { AppError, handleApiError, ok, okList } from "@/lib/api/response";
import { createContentItemSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import { requireBrandInOrg } from "@/features/brands/services/brand-sync";
import { CURRENT_SCHEMA_VERSION, type ContentItemDoc, type MemberDoc } from "@/types/domain";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const scope = assertPermission(ctx.member, "content", "read");

    const sp = req.nextUrl.searchParams;
    const brandId = sp.get("brandId");
    const contentType = sp.get("type");
    const platform = sp.get("platform");
    const status = sp.get("status");
    const ownerId = sp.get("ownerId");
    const priority = sp.get("priority");
    const dateFrom = sp.get("dateFrom");
    const dateTo = sp.get("dateTo");
    const includeArchived = sp.get("includeArchived") === "true";

    let query = orgCollection("contentItems", ctx.orgId) as FirebaseFirestore.Query;
    if (brandId) {
      assertPermission(ctx.member, "content", "read", brandId);
      query = query.where("brandId", "==", brandId);
    }

    const snap = await query.get();
    let items = snap.docs.map((d) => d.data() as ContentItemDoc);

    if (scope === "assigned") {
      const allowed = new Set(ctx.member.assignedBrandIds);
      items = items.filter((item) => allowed.has(item.brandId));
    }

    items = items.filter((item) => {
      if (!includeArchived && item.archivedAt) return false;
      if (contentType && item.contentType !== contentType) return false;
      if (platform && !item.platforms.includes(platform as ContentItemDoc["platforms"][number])) {
        return false;
      }
      if (status && item.workflowStatus !== status) return false;
      if (ownerId && item.ownerId !== ownerId) return false;
      if (priority && item.priority !== priority) return false;
      const effectiveDate = item.targetPublishDate || item.plannedDate;
      if (dateFrom && (!effectiveDate || effectiveDate < dateFrom)) return false;
      if (dateTo && (!effectiveDate || effectiveDate > dateTo)) return false;
      return true;
    });

    items.sort((a, b) => {
      const da = a.targetPublishDate || a.plannedDate || "9999-12-31";
      const db = b.targetPublishDate || b.plannedDate || "9999-12-31";
      return da.localeCompare(db) || b.createdAt.localeCompare(a.createdAt);
    });

    return okList(items);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const input = createContentItemSchema.parse(await req.json());
    assertPermission(ctx.member, "content", "create", input.brandId);

    const brand = await requireBrandInOrg(input.brandId, ctx.orgId);

    let ownerName: string | undefined;
    if (input.ownerId) {
      const ownerSnap = await orgSubDoc("members", input.ownerId, ctx.orgId).get();
      if (!ownerSnap.exists) {
        throw new AppError(422, "VALIDATION_ERROR", "Assigned owner does not exist in organization.");
      }
      ownerName = (ownerSnap.data() as MemberDoc).displayName;
    }

    const normalizedCode = input.contentCode.toUpperCase();
    const existingCode = await orgCollection("contentItems", ctx.orgId)
      .where("contentCode", "==", normalizedCode)
      .limit(1)
      .get();

    if (!existingCode.empty) {
      throw new AppError(409, "CONFLICT", `Content code ${normalizedCode} already exists.`);
    }

    const ref = orgCollection("contentItems", ctx.orgId).doc();
    const nowIso = new Date().toISOString();

    const item: ContentItemDoc = {
      id: ref.id,
      organizationId: ctx.orgId,
      brandId: brand.id,
      brandName: brand.name,
      contentCode: normalizedCode,
      title: input.title,
      contentType: input.contentType,
      platforms: input.platforms,
      brief: input.brief,
      referenceUrls: input.referenceUrls,
      caption: input.caption,
      cta: input.cta,
      hashtags: input.hashtags,
      priority: input.priority,
      workflowStatus: input.workflowStatus,
      plannedDate: input.plannedDate,
      targetPublishDate: input.targetPublishDate,
      ownerId: input.ownerId,
      ownerName,
      campaignName: input.campaignName,
      shootIds: [],
      schemaVersion: CURRENT_SCHEMA_VERSION,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await getAdminDb().runTransaction(async (tx) => {
      tx.set(ref, item);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "contentItem",
        entityId: item.id,
        action: "CONTENT_CREATED",
        after: {
          brandId: item.brandId,
          contentCode: item.contentCode,
          title: item.title,
          workflowStatus: item.workflowStatus,
        },
        orgId: ctx.orgId,
        transaction: tx,
      });
    });

    return ok(item, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
