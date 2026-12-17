import { cookies } from "next/headers";
import { ok } from "@/lib/api/response";
import { getAdminAuth } from "@/server/firebase-admin/admin";
import { SESSION_COOKIE_NAME } from "@/server/auth/session";

export async function POST() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (sessionCookie) {
    try {
      const decoded = await getAdminAuth().verifySessionCookie(sessionCookie);
      await getAdminAuth().revokeRefreshTokens(decoded.uid);
    } catch {
      // Ignore invalid or expired cookies during logout
    }
  }

  const response = ok({ loggedOut: true });
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
