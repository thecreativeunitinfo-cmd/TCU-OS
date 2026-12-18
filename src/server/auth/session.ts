import "server-only";

import { cookies } from "next/headers";
import { AppError } from "@/lib/api/response";
import { isAuthTemporarilyDisabled } from "@/server/auth/auth-flag";
import { getAdminAuth, getOrgId, orgSubDoc } from "@/server/firebase-admin/admin";
import { CURRENT_SCHEMA_VERSION, type MemberDoc } from "@/types/domain";

export const SESSION_COOKIE_NAME = "tcu_session";
export const SESSION_EXPIRES_IN_MS = 1000 * 60 * 60 * 24 * 5; // 5 days

export interface AuthenticatedContext {
  uid: string;
  email: string;
  orgId: string;
  member: MemberDoc;
}

function getDevBypassContext(): AuthenticatedContext {
  const orgId = getOrgId();
  const email = (process.env.SEED_OWNER_EMAIL || "thecreativeunit.info@gmail.com").toLowerCase();
  const displayName = process.env.SEED_OWNER_NAME || "Shubham S. Toke";
  const nowIso = "2026-12-17T00:00:00.000Z";

  return {
    uid: "dev-owner",
    email,
    orgId,
    member: {
      uid: "dev-owner",
      organizationId: orgId,
      displayName,
      email,
      role: "FOUNDER_DIRECTOR",
      assignedBrandIds: [],
      permissions: [],
      isActive: true,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  };
}

export async function requireSession(): Promise<AuthenticatedContext> {
  if (isAuthTemporarilyDisabled()) {
    return getDevBypassContext();
  }

  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!sessionCookie) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
  }

  let decoded: { uid: string; email?: string };
  try {
    decoded = await getAdminAuth().verifySessionCookie(sessionCookie, true);
  } catch {
    throw new AppError(401, "UNAUTHORIZED", "Session expired or revoked.");
  }

  const orgId = getOrgId();
  const memberSnap = await orgSubDoc("members", decoded.uid, orgId).get();
  if (!memberSnap.exists) {
    throw new AppError(403, "FORBIDDEN", "Account is not a member of this organization.");
  }

  const member = memberSnap.data() as MemberDoc;
  if (!member.isActive) {
    throw new AppError(403, "FORBIDDEN", "Account has been deactivated.");
  }

  return {
    uid: decoded.uid,
    email: decoded.email ?? member.email,
    orgId,
    member,
  };
}
