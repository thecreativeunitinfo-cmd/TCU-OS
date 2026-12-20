"use client";

async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const payload = (await res.json()) as { error?: { message?: string } };
    return payload.error?.message || fallback;
  } catch {
    return `${fallback} (HTTP ${res.status})`;
  }
}

export async function exchangeTokenForSession(idToken: string): Promise<void> {
  const sessionRes = await fetch("/api/v1/auth/session", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken }),
  });

  if (!sessionRes.ok) {
    throw new Error(await readErrorMessage(sessionRes, "Unable to start sign-in session."));
  }

  const meRes = await fetch("/api/v1/auth/me", {
    credentials: "same-origin",
    cache: "no-store",
  });

  if (meRes.status === 403) {
    const acceptRes = await fetch("/api/v1/people/invitations/accept", {
      method: "POST",
      credentials: "same-origin",
    });
    if (!acceptRes.ok) {
      throw new Error(
        await readErrorMessage(acceptRes, "Unable to initialize your team member profile."),
      );
    }
    return;
  }

  if (!meRes.ok) {
    throw new Error(
      await readErrorMessage(
        meRes,
        "Sign-in cookie was not accepted by the browser. Please check your URL/protocol and try again.",
      ),
    );
  }
}
