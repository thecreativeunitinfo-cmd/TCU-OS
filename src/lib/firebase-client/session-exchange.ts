"use client";

export class ApprovalRequiredError extends Error {
  readonly email: string;
  constructor(message: string, email: string) {
    super(message);
    this.name = "ApprovalRequiredError";
    this.email = email;
  }
}

async function readErrorPayload(res: Response, fallback: string): Promise<{
  message: string;
  details: Array<{ reason?: string; email?: string }>;
}> {
  try {
    const payload = (await res.json()) as {
      error?: { message?: string; details?: Array<{ reason?: string; email?: string }> };
    };
    return {
      message: payload.error?.message || fallback,
      details: payload.error?.details ?? [],
    };
  } catch {
    return { message: `${fallback} (HTTP ${res.status})`, details: [] };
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
    const { message, details } = await readErrorPayload(
      sessionRes,
      "Unable to start sign-in session.",
    );
    const approvalDetail = details.find((d) => d.reason === "APPROVAL_REQUIRED");
    if (sessionRes.status === 403 && approvalDetail) {
      throw new ApprovalRequiredError(message, approvalDetail.email || "");
    }
    throw new Error(message);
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
      const { message } = await readErrorPayload(
        acceptRes,
        "Unable to initialize your team member profile.",
      );
      throw new Error(message);
    }
    return;
  }

  if (!meRes.ok) {
    const { message } = await readErrorPayload(
      meRes,
      "Sign-in cookie was not accepted by the browser. Please check your URL/protocol and try again.",
    );
    throw new Error(message);
  }
}
