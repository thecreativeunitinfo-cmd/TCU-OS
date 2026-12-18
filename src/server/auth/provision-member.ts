import { orgCollection } from "@/server/firebase-admin/admin";
import {
  CURRENT_SCHEMA_VERSION,
  type InvitationDoc,
  type MemberDoc,
  type Role,
} from "@/types/domain";

/** Resolves the workspace role for a self-registered member when no invitation exists. */
export async function resolveOpenSignupRole(params: {
  email: string;
  orgId: string;
}): Promise<Role> {
  const seedOwnerEmail = process.env.SEED_OWNER_EMAIL?.trim().toLowerCase();
  if (seedOwnerEmail && params.email.toLowerCase() === seedOwnerEmail) {
    return "FOUNDER_DIRECTOR";
  }

  const existingMembers = await orgCollection("members", params.orgId).limit(1).get();
  return existingMembers.empty ? "FOUNDER_DIRECTOR" : "UI_UX_GRAPHIC_DESIGNER";
}

/** Builds a normalized MemberDoc from an active invitation or open sign-up fallback role. */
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
