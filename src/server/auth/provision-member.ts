import { orgCollection } from "@/server/firebase-admin/admin";
import {
  CURRENT_SCHEMA_VERSION,
  type InvitationDoc,
  type MemberDoc,
  type Role,
} from "@/types/domain";

/** Returns true only for the configured bootstrap owner email. */
export function isBootstrapOwnerEmail(email: string): boolean {
  const seedOwnerEmail = process.env.SEED_OWNER_EMAIL?.trim().toLowerCase();
  return Boolean(seedOwnerEmail && email.trim().toLowerCase() === seedOwnerEmail);
}

/**
 * Returns true if the org has zero members and this email is allowed to bootstrap
 * the initial Owner/Founder account.
 */
export async function canBootstrapInitialOwner(params: {
  email: string;
  orgId: string;
}): Promise<boolean> {
  if (!isBootstrapOwnerEmail(params.email)) return false;
  const existingMembers = await orgCollection("members", params.orgId).limit(1).get();
  return existingMembers.empty;
}

/** Builds a normalized MemberDoc from an active Admin invitation or bootstrap owner role. */
export function buildMemberDoc(params: {
  uid: string;
  orgId: string;
  email: string;
  displayName: string;
  nowIso: string;
  invite: InvitationDoc | null;
  fallbackRole: Role;
}): MemberDoc {
  const role = params.invite?.role ?? params.fallbackRole;
  return {
    uid: params.uid,
    organizationId: params.orgId,
    displayName: params.displayName,
    email: params.email,
    role,
    employmentType:
      params.invite?.employmentType ?? (role === "FREELANCER" ? "FREELANCE" : "IN_HOUSE"),
    ...(params.invite?.specialty ? { specialty: params.invite.specialty } : {}),
    assignedBrandIds: params.invite?.assignedBrandIds ?? [],
    permissions: params.invite?.permissions ?? [],
    isActive: true,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    createdAt: params.nowIso,
    updatedAt: params.nowIso,
  };
}
