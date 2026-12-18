import { NextRequest } from "next/server";
import { AppError, handleApiError, ok, okList } from "@/lib/api/response";
import { createPublicationSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import { requireBrandInOrg } from "@/features/brands/services/brand-sync";
import { validatePublicationState } from "@/features/publishing/services/publishing-metrics";
import {
  CURRENT_SCHEMA_VERSION,
  type ContentItemDoc,
  type PublicationDoc,
} from "@/types/domain";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const scope = assertPermission(ctx.member, "publishing", "read");

    const sp = req.nextUrl.searchParams;
    const brandId = sp.get("brandId");
    const contentId = sp.get("contentId");
    const status = sp.get("status");
    const platform = sp.get("platform");
    const from = sp.get("from");
    const to = sp.get("to");

    let query = orgCollection("publications", ctx.orgId) as FirebaseFirestore.Query;
    if (brandId) {
      assertPermission(ctx.member, "publishing", "read", brandId);
      query = query.where("brandId", "==", brandId);
    }

    const snap = await query.get();
    let pubs = snap.docs.map((d) => d.data() as PublicationDoc);

    if (scope === "assigned") {
      const allowed = new Set(ctx.member.assignedBrandIds);
      pubs = pubs.filter((p) => allowed.has(p.brandId));
    }

    pubs = pubs.filter((p) => {
      if (contentId && p.contentId !== contentId) return false;
      if (status && p.status !== status) return false;
      if (platform && p.platform !== platform) return false;
      const dateRef = p.publishedAt ?? p.scheduledAt ?? p.createdAt;
      if (from && dateRef < from) return false;
      if (to && dateRef > to) return false;
      return true;
    });

    pubs.sort((a, b) => {
      const da = a.publishedAt ?? a.scheduledAt ?? a.createdAt;
      const db = b.publishedAt ?? b.scheduledAt ?? b.createdAt;
      return db.localeCompare(da);
    });

    return okList(pubs);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const input = createPublicationSchema.parse(await req.json());
    assertPermission(ctx.member, "publishing", "create", input.brandId);

    validatePublicationState({
      status: input.status,
      scheduledAt: input.scheduledAt,
    });

    const brand = await requireBrandInOrg(input.brandId, ctx.orgId);
    const contentSnap = await orgSubDoc("contentItems", input.contentId, ctx.orgId).get();
    if (!contentSnap.exists) {
      throw new AppError(404, "NOT_FOUND", "Linked content item not found.");
    }
    const content = contentSnap.data() as ContentItemDoc;
    if (content.brandId !== brand.id) {
      throw new AppError(422, "VALIDATION_ERROR", "Content item belongs to a different brand.");
    }

    const ref = orgCollection("publications", ctx.orgId).doc();
    const nowIso = new Date().toISOString();

    const doc: PublicationDoc = {
      id: ref.id,
      organizationId: ctx.orgId,
      brandId: brand.id,
      brandName: brand.name,
      contentId: content.id,
      contentTitle: content.title,
      platform: input.platform,
      ...(input.scheduledAt ? { scheduledAt: input.scheduledAt } : {}),
      status: input.status,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await getAdminDb().runTransaction(async (tx) => {
      tx.set(ref, doc);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "publication",
        entityId: doc.id,
        action: "PUBLICATION_CREATED",
        after: {
          brandId: doc.brandId,
          contentId: doc.contentId,
          platform: doc.platform,
          status: doc.status,
          scheduledAt: doc.scheduledAt ?? null,
        },
        orgId: ctx.orgId,
        transaction: tx,
      });
    });

    return ok(doc, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
