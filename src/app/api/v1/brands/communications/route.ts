import { NextRequest } from "next/server";
import { handleApiError, ok, okList } from "@/lib/api/response";
import { createCommunicationSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import { requireBrandInOrg } from "@/features/brands/services/brand-sync";
import {
  CURRENT_SCHEMA_VERSION,
  type BrandContactDoc,
  type CommunicationDoc,
} from "@/types/domain";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const scope = assertPermission(ctx.member, "communications", "read");

    const sp = req.nextUrl.searchParams;
    const brandId = sp.get("brandId");
    const channel = sp.get("channel");
    const status = sp.get("status");
    const pendingFrom = sp.get("pendingFrom");
    const overdueOnly = sp.get("overdueOnly") === "true";

    let query = orgCollection("communications", ctx.orgId) as FirebaseFirestore.Query;
    if (brandId) {
      assertPermission(ctx.member, "communications", "read", brandId);
      query = query.where("brandId", "==", brandId);
    }

    const snap = await query.get();
    let logs = snap.docs.map((d) => d.data() as CommunicationDoc);

    if (scope === "assigned") {
      const allowed = new Set(ctx.member.assignedBrandIds);
      logs = logs.filter((c) => allowed.has(c.brandId));
    }

    const nowMs = Date.now();
    logs = logs.filter((c) => {
      if (channel && c.channel !== channel) return false;
      if (status && c.status !== status) return false;
      if (pendingFrom && c.pendingFrom !== pendingFrom) return false;
      if (overdueOnly) {
        if (c.status === "RESOLVED" || !c.followUpAt) return false;
        if (Date.parse(c.followUpAt) >= nowMs) return false;
      }
      return true;
    });

    logs.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
    return okList(logs);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const input = createCommunicationSchema.parse(await req.json());
    assertPermission(ctx.member, "communications", "create", input.brandId);

    const brand = await requireBrandInOrg(input.brandId, ctx.orgId);

    let contactName: string | undefined;
    if (input.contactId) {
      const cSnap = await orgSubDoc("brandContacts", input.contactId, ctx.orgId).get();
      if (cSnap.exists) {
        contactName = (cSnap.data() as BrandContactDoc).name;
      }
    }

    const ref = orgCollection("communications", ctx.orgId).doc();
    const nowIso = new Date().toISOString();

    const doc: CommunicationDoc = {
      id: ref.id,
      organizationId: ctx.orgId,
      brandId: brand.id,
      brandName: brand.name,
      ...(input.contactId ? { contactId: input.contactId } : {}),
      ...(contactName ? { contactName } : {}),
      occurredAt: input.occurredAt,
      channel: input.channel,
      summary: input.summary,
      pendingFrom: input.pendingFrom,
      ...(input.followUpAt ? { followUpAt: input.followUpAt } : {}),
      status: input.status,
      createdById: ctx.uid,
      createdByName: ctx.member.displayName,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await getAdminDb().runTransaction(async (tx) => {
      tx.set(ref, doc);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "communication",
        entityId: doc.id,
        action: "COMMUNICATION_LOGGED",
        after: {
          brandId: doc.brandId,
          channel: doc.channel,
          pendingFrom: doc.pendingFrom,
          status: doc.status,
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
