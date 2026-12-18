import { NextRequest } from "next/server";
import { handleApiError, ok, okList } from "@/lib/api/response";
import { createBrandPackageSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import { requireBrandInOrg } from "@/features/brands/services/brand-sync";
import { CURRENT_SCHEMA_VERSION, type BrandPackageDoc } from "@/types/domain";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ brandId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { brandId } = await context.params;
    assertPermission(ctx.member, "brands", "read", brandId);

    const snap = await orgCollection("brandPackages", ctx.orgId)
      .where("brandId", "==", brandId)
      .get();

    const packages = snap.docs
      .map((d) => d.data() as BrandPackageDoc)
      .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));

    return okList(packages);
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
    const input = createBrandPackageSchema.parse(await req.json());
    const pkgRef = orgCollection("brandPackages", ctx.orgId).doc();
    const brandRef = orgSubDoc("brands", brandId, ctx.orgId);
    const nowIso = new Date().toISOString();

    const brandPkg: BrandPackageDoc = {
      id: pkgRef.id,
      organizationId: ctx.orgId,
      brandId,
      brandName: brand.name,
      packageName: input.packageName,
      effectiveFrom: input.effectiveFrom,
      effectiveTo: input.effectiveTo,
      feePaise: input.feePaise,
      currency: input.currency,
      deliverableRules: input.deliverableRules,
      notes: input.notes,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await getAdminDb().runTransaction(async (tx) => {
      tx.set(pkgRef, brandPkg);
      // Keep current brand summary fields synchronized with newly assigned package
      tx.update(brandRef, {
        packageName: input.packageName,
        monthlyFeePaise: input.feePaise,
        currency: input.currency,
        updatedAt: nowIso,
      });

      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "brandPackage",
        entityId: brandPkg.id,
        action: "BRAND_PACKAGE_CREATED",
        after: {
          brandId,
          packageName: brandPkg.packageName,
          effectiveFrom: brandPkg.effectiveFrom,
          feePaise: brandPkg.feePaise,
        },
        orgId: ctx.orgId,
        transaction: tx,
      });
    });

    return ok(brandPkg, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
