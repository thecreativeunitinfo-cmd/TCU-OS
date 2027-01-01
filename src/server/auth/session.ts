import "server-only";

import { cache } from "react";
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

const SESSION_CACHE_TTL_MS = 20_000;
const SESSION_CACHE_MAX_ENTRIES = 200;
const sessionCache = new Map<string, { ctx: AuthenticatedContext; expiresAt: number }>();

export function invalidateSessionCacheByUid(uid: string): void {
  for (const [key, entry] of sessionCache.entries()) {
    if (entry.ctx.uid === uid) {
      sessionCache.delete(key);
    }
  }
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

/**
 * Per-request memoized (`cache`) + short 20s TTL cached session resolver.
 * Cuts auth round-trips from 4 calls per page render down to 1 (and 0 on
 * rapid back-to-back navigation/saves within 20s).
 */
export const requireSession = cache(async (): Promise<AuthenticatedContext> => {
  if (isAuthTemporarilyDisabled()) {
    return getDevBypassContext();
  }

  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!sessionCookie) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
  }

  const now = Date.now();
  const cached = sessionCache.get(sessionCookie);
  if (cached && cached.expiresAt > now) {
    return cached.ctx;
  }

  let decoded: { uid: string; email?: string };
  try {
    decoded = await getAdminAuth().verifySessionCookie(sessionCookie, false);
  } catch {
    sessionCache.delete(sessionCookie);
    throw new AppError(401, "UNAUTHORIZED", "Session expired or revoked.");
  }

  const orgId = getOrgId();
  const memberSnap = await orgSubDoc("members", decoded.uid, orgId).get();
  if (!memberSnap.exists) {
    sessionCache.delete(sessionCookie);
    throw new AppError(403, "FORBIDDEN", "Account is not a member of this organization.");
  }

  const member = memberSnap.data() as MemberDoc;
  if (!member.isActive) {
    sessionCache.delete(sessionCookie);
    throw new AppError(403, "FORBIDDEN", "Account has been deactivated.");
  }

  const ctx: AuthenticatedContext = {
    uid: decoded.uid,
    email: decoded.email ?? member.email,
    orgId,
    member,
  };

  if (sessionCache.size >= SESSION_CACHE_MAX_ENTRIES) {
    const oldestKey = sessionCache.keys().next().value;
    if (oldestKey) sessionCache.delete(oldestKey);
  }
  sessionCache.set(sessionCookie, { ctx, expiresAt: now + SESSION_CACHE_TTL_MS });

  return ctx;
});
