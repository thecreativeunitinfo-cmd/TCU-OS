"use client";

export async function exchangeTokenForSession(idToken: string): Promise<void> {
  const sessionRes = await fetch("/api/v1/auth/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken }),
  });

  if (!sessionRes.ok) {
    const payload = (await sessionRes.json()) as { error?: { message?: string } };
    throw new Error(payload.error?.message || "Unable to start sign-in session.");
  }

  const meRes = await fetch("/api/v1/auth/me");
  if (meRes.status === 403) {
    const acceptRes = await fetch("/api/v1/people/invitations/accept", { method: "POST" });
    if (!acceptRes.ok) {
      const payload = (await acceptRes.json()) as { error?: { message?: string } };
      throw new Error(payload.error?.message || "Unable to initialize your team member profile.");
    }
  }
}
