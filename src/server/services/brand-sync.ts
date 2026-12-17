import "server-only";

import { AppError } from "@/lib/api/response";
import { getAdminDb, orgCollection, orgSubDoc } from "@/server/firebase-admin/admin";
import type { BrandDoc } from "@/types/domain";

export async function requireBrandInOrg(brandId: string, orgId: string): Promise<BrandDoc> {
  const snap = await orgSubDoc("brands", brandId, orgId).get();
  if (!snap.exists) {
    throw new AppError(404, "NOT_FOUND", `Brand ${brandId} not found.`);
  }
  const brand = snap.data() as BrandDoc;
  if (brand.organizationId !== orgId) {
    throw new AppError(404, "NOT_FOUND", `Brand ${brandId} not found.`);
  }
  return brand;
}

/**
 * Propagates a display name change to denormalized brandName fields across operational collections.
 */
export async function syncDenormalizedBrandName(
  orgId: string,
  brandId: string,
  nextBrandName: string,
): Promise<void> {
  const db = getAdminDb();
  const collections = ["contentItems", "deliverablePlans", "brandContacts", "brandPackages"];
  const nowIso = new Date().toISOString();

  for (const colName of collections) {
    const snap = await orgCollection(colName, orgId).where("brandId", "==", brandId).get();
    if (snap.empty) continue;

    // Firestore batches support up to 500 writes.
    for (let i = 0; i < snap.docs.length; i += 450) {
      const batch = db.batch();
      for (const doc of snap.docs.slice(i, i + 450)) {
        batch.update(doc.ref, { brandName: nextBrandName, updatedAt: nowIso });
      }
      await batch.commit();
    }
  }
}
