import { NextRequest } from "next/server";
import { AppError, handleApiError, ok, okList } from "@/lib/api/response";
import { createBrandSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import { CURRENT_SCHEMA_VERSION, type BrandDoc } from "@/types/domain";

export async function GET() {
  try {
    const ctx = await requireSession();
    const scope = assertPermission(ctx.member, "brands", "read");

    const snap = await orgCollection("brands", ctx.orgId).orderBy("name", "asc").get();
    let brands = snap.docs.map((doc) => doc.data() as BrandDoc);

    if (scope === "assigned") {
      const allowed = new Set(ctx.member.assignedBrandIds);
      brands = brands.filter((b) => allowed.has(b.id));
    }

    return okList(brands);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireSession();
    assertPermission(ctx.member, "brands", "create");

    const input = createBrandSchema.parse(await req.json());
    const derivedCode = input.name
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 20);
    const resolvedCode =
      input.brandCode ||
      (derivedCode.length >= 2 ? derivedCode : `BRAND_${Date.now().toString().slice(-6)}`);
    const brandId = resolvedCode;
    const brandRef = orgSubDoc("brands", brandId, ctx.orgId);

    const created = await getAdminDb().runTransaction(async (tx) => {
      const existing = await tx.get(brandRef);
      if (existing.exists) {
        throw new AppError(409, "CONFLICT", `Brand ${input.name} (${brandId}) already exists.`);
      }

      const nowIso = new Date().toISOString();
      const brand: BrandDoc = {
        id: brandId,
        organizationId: ctx.orgId,
        brandCode: resolvedCode,
        name: input.name,
        ...(input.legalName ? { legalName: input.legalName } : {}),
        ...(input.sector ? { sector: input.sector } : {}),
        ...(input.instagramHandle ? { instagramHandle: input.instagramHandle } : {}),
        ...(input.caseStudyUrl ? { caseStudyUrl: input.caseStudyUrl } : {}),
        ...(input.services ? { services: input.services } : {}),
        engagementType: input.engagementType,
        status: input.status,
        ...(input.packageName ? { packageName: input.packageName } : {}),
        monthlyFeePaise: input.monthlyFeePaise,
        advanceReceived: Boolean(input.advanceReceived),
        advanceAmountPaise: input.advanceReceived ? (input.advanceAmountPaise ?? 0) : 0,
        ...(input.reelCount !== undefined ? { reelCount: input.reelCount } : {}),
        ...(input.postCarouselCount !== undefined
          ? { postCarouselCount: input.postCarouselCount }
          : {}),
        ...(input.storyCount !== undefined ? { storyCount: input.storyCount } : {}),
        currency: input.currency,
        ...(input.billingDay !== undefined ? { billingDay: input.billingDay } : {}),
        ...(input.startDate ? { startDate: input.startDate } : {}),
        ...(input.renewalDate ? { renewalDate: input.renewalDate } : {}),
        ...(input.accountManagerId ? { accountManagerId: input.accountManagerId } : {}),
        ...(input.billingAddress ? { billingAddress: input.billingAddress } : {}),
        ...(input.gstin ? { gstin: input.gstin } : {}),
        ...(input.placeOfSupply ? { placeOfSupply: input.placeOfSupply } : {}),
        ...(input.notes ? { notes: input.notes } : {}),
        schemaVersion: CURRENT_SCHEMA_VERSION,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      tx.set(brandRef, brand);
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "brand",
        entityId: brand.id,
        action: "BRAND_CREATED",
        after: { brandCode: brand.brandCode, name: brand.name, status: brand.status },
        orgId: ctx.orgId,
        transaction: tx,
      });

      return brand;
    });

    return ok(created, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
