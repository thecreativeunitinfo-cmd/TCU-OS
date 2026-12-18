import { NextRequest } from "next/server";
import { handleApiError, ok, okList } from "@/lib/api/response";
import { createBrandContactSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgCollection } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import { requireBrandInOrg } from "@/features/brands/services/brand-sync";
import { CURRENT_SCHEMA_VERSION, type BrandContactDoc } from "@/types/domain";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ brandId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { brandId } = await context.params;
    assertPermission(ctx.member, "brands", "read", brandId);

    const snap = await orgCollection("brandContacts", ctx.orgId)
      .where("brandId", "==", brandId)
      .get();

    const contacts = snap.docs
      .map((d) => d.data() as BrandContactDoc)
      .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.name.localeCompare(b.name));

    return okList(contacts);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ brandId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { brandId } = await context.params;
    assertPermission(ctx.member, "brands", "update", brandId);

    const brand = await requireBrandInOrg(brandId, ctx.orgId);
    const input = createBrandContactSchema.parse(await req.json());
    const contactRef = orgCollection("brandContacts", ctx.orgId).doc();
    const nowIso = new Date().toISOString();

    const contact: BrandContactDoc = {
      id: contactRef.id,
      organizationId: ctx.orgId,
      brandId,
      brandName: brand.name,
      name: input.name,
      designation: input.designation,
      email: input.email || undefined,
      phone: input.phone,
      isPrimary: input.isPrimary,
      notes: input.notes,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await getAdminDb().runTransaction(async (tx) => {
      tx.set(contactRef, contact);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "brandContact",
        entityId: contact.id,
        action: "BRAND_CONTACT_CREATED",
        after: { brandId, name: contact.name, isPrimary: contact.isPrimary },
        orgId: ctx.orgId,
        transaction: tx,
      });
    });

    return ok(contact, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
