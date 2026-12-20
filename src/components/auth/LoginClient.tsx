"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Mail, User } from "lucide-react";
import {
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from "firebase/auth";
import { AuthCard } from "@/components/auth/AuthCard";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { getFirebaseClientServices } from "@/lib/firebase-client/client";
import {
  ApprovalRequiredError,
  exchangeTokenForSession,
} from "@/lib/firebase-client/session-exchange";

type LoginMode = "signin" | "forgot";

function formatAuthError(err: unknown, fallback: string): string {
  const code = (err as { code?: string })?.code;
  if (
    code === "auth/invalid-credential" ||
    code === "auth/wrong-password" ||
    code === "auth/user-not-found"
  ) {
    return "Invalid email or password. If you haven't created an account yet, click \"Create your account\" below.";
  }
  if (code === "auth/too-many-requests") {
    return "Too many failed attempts. Please wait a few minutes or use Forgot password.";
  }
  if (code === "auth/popup-closed-by-user") {
    return "Google sign-in popup was closed before completing.";
  }
  if (code === "auth/unauthorized-domain") {
    return "This domain is not yet added to Firebase Auth Authorized Domains.";
  }
  return err instanceof Error ? err.message : fallback;
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.2-1.5 3.6-5.4 3.6-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.1 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.6 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z"
      />
      <path
        fill="#34A853"
        d="M3.3 7.3l3.2 2.3C7.4 7.7 9.5 6.2 12 6.2c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.1 14.6 2.2 12 2.2 8.2 2.2 4.9 4.3 3.3 7.3z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.8c2.6 0 4.8-.9 6.4-2.4l-3-2.4c-.8.6-1.9 1-3.4 1-2.6 0-4.8-1.7-5.6-4.1l-3.2 2.5c1.6 3.2 4.9 5.4 8.8 5.4z"
      />
      <path
        fill="#4285F4"
        d="M21.4 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.4c-.3 1.3-1 2.3-2 3l3 2.4c1.8-1.6 3-4.1 3-7.7z"
      />
    </svg>
  );
}

export function LoginClient() {
  const [mode, setMode] = useState<LoginMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function switchMode(nextMode: LoginMode) {
    setMode(nextMode);
    setError(null);
    setNotice(null);
    setPassword("");
  }

  async function handleEmailSignIn(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const { auth } = getFirebaseClientServices();
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      const idToken = await credential.user.getIdToken();
      await exchangeTokenForSession(idToken);
      window.location.assign("/overview");
    } catch (err) {
      if (err instanceof ApprovalRequiredError) {
        const params = new URLSearchParams({ reason: "approval_required" });
        const targetEmail = err.email || email.trim();
        if (targetEmail) params.set("email", targetEmail);
        window.location.assign(`/signup?${params.toString()}`);
        return;
      }
      setError(formatAuthError(err, "Sign-in failed."));
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const { auth } = getFirebaseClientServices();
      const provider = new GoogleAuthProvider();
      const credential = await signInWithPopup(auth, provider);
      const idToken = await credential.user.getIdToken();
      await exchangeTokenForSession(idToken);
      window.location.assign("/overview");
    } catch (err) {
      if (err instanceof ApprovalRequiredError) {
        const params = new URLSearchParams({ reason: "approval_required" });
        if (err.email) params.set("email", err.email);
        window.location.assign(`/signup?${params.toString()}`);
        return;
      }
      setError(formatAuthError(err, "Google sign-in failed."));
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError("Enter your email address.");
      return;
    }
    setLoading(true);
    try {
      const { auth } = getFirebaseClientServices();
      await sendPasswordResetEmail(auth, trimmedEmail);
      setNotice(
        `Password reset link sent to ${trimmedEmail}. Check your inbox (and spam folder) to set a new password.`,
      );
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === "auth/user-not-found") {
        setNotice(
          `If an account exists for ${trimmedEmail}, a password reset link has been sent.`,
        );
      } else {
        setError(formatAuthError(err, "Could not send password reset email."));
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard
      title={mode === "signin" ? "Sign In" : "Reset Password"}
      subtitle={
        mode === "signin"
          ? "Sign in with any email or Google account."
          : "Enter your email address to receive a password reset link."
      }
      error={error}
      notice={notice}
    >
      {mode === "signin" && (
        <>
          <form onSubmit={handleEmailSignIn} className="mt-5 space-y-3.5">
            <div>
              <label
                htmlFor="email"
                className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Email address
              </label>
              <div className="relative">
                <User
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
                />
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-2 pr-4 pl-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--focus-ring)] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <PasswordInput
              id="password"
              label="Password"
              value={password}
              onChange={setPassword}
              autoComplete="current-password"
              placeholder="password"
            />

            <div className="flex justify-end px-1 text-xs">
              <button
                type="button"
                onClick={() => switchMode("forgot")}
                className="font-semibold text-[var(--tcu-blue)] hover:underline"
              >
                Forgot password?
              </button>
            </div>

            <div className="pt-1">
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-[var(--tcu-navy)] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[var(--tcu-navy-hover)] disabled:opacity-60"
              >
                {loading ? "Signing in..." : "Sign In"}
              </button>
            </div>
          </form>

          <div className="mt-5 flex flex-col items-center gap-3">
            <div className="flex items-center gap-3">
              <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                Or continue with
              </span>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                title="Continue with Google"
                aria-label="Continue with Google"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-white shadow-2xs transition hover:bg-[var(--bg-canvas)] disabled:opacity-60"
              >
                <GoogleMark />
              </button>
            </div>

            <p className="text-center text-xs font-medium text-[var(--text-secondary)]">
              New to TCU-OS?{" "}
              <Link href="/signup" className="font-bold text-[var(--tcu-blue)] hover:underline">
                Create your account
              </Link>
            </p>
          </div>
        </>
      )}

      {mode === "forgot" && (
        <form onSubmit={handleForgotPassword} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="reset-email"
              className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
            >
              Email address
            </label>
            <div className="relative">
              <Mail
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
              />
              <input
                id="reset-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-2 pr-4 pl-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--focus-ring)] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[var(--tcu-navy)] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[var(--tcu-navy-hover)] disabled:opacity-60"
          >
            {loading ? "Sending reset link..." : "Send reset link"}
          </button>

          <div className="pt-1 text-center text-xs">
            <button
              type="button"
              onClick={() => switchMode("signin")}
              className="font-semibold text-[var(--tcu-blue)] hover:underline"
            >
              ← Back to sign in
            </button>
          </div>
        </form>
      )}
    </AuthCard>
  );
}
