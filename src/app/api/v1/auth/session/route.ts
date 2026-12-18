import { NextRequest } from "next/server";
import { z } from "zod";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { getAdminAuth, getOrgId, orgSubDoc } from "@/server/firebase-admin/admin";
import { SESSION_COOKIE_NAME, SESSION_EXPIRES_IN_MS } from "@/server/auth/session";
import type { MemberDoc } from "@/types/domain";

const sessionRequestSchema = z.object({
  idToken: z.string().min(10),
});

export async function POST(req: NextRequest) {
  try {
    const body = sessionRequestSchema.parse(await req.json());
    const auth = getAdminAuth();
    let decoded: { uid: string; email?: string };
    try {
      decoded = await auth.verifyIdToken(body.idToken, true);
    } catch {
      throw new AppError(401, "UNAUTHORIZED", "Invalid or expired sign-in token.");
    }
    const orgId = getOrgId();

    const email = decoded.email?.toLowerCase();
    if (!email) {
      throw new AppError(400, "BAD_REQUEST", "A valid email address is required to sign in.");
    }

    const memberSnap = await orgSubDoc("members", decoded.uid, orgId).get();
    if (memberSnap.exists) {
      const member = memberSnap.data() as MemberDoc;
      if (!member.isActive) {
        throw new AppError(403, "FORBIDDEN", "Your account has been deactivated.");
      }
    }

    const sessionCookie = await auth.createSessionCookie(body.idToken, {
      expiresIn: SESSION_EXPIRES_IN_MS,
    });

    const response = ok({ authenticated: true, uid: decoded.uid });
    response.cookies.set(SESSION_COOKIE_NAME, sessionCookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: Math.floor(SESSION_EXPIRES_IN_MS / 1000),
    });

    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
