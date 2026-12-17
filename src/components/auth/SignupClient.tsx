"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
} from "firebase/auth";
import { AuthCard } from "@/components/auth/AuthCard";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { getFirebaseClientServices } from "@/lib/firebase-client/client";
import { exchangeTokenForSession } from "@/lib/firebase-client/session-exchange";

export function SignupClient() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleEmailSignUp(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const signupRes = await fetch("/api/v1/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          displayName: displayName.trim() || undefined,
        }),
      });

      if (!signupRes.ok) {
        const payload = (await signupRes.json()) as { error?: { message?: string } };
        throw new Error(payload.error?.message || "Unable to complete sign-up.");
      }

      const { auth } = getFirebaseClientServices();
      const credential = await signInWithEmailAndPassword(auth, email, password);
      const idToken = await credential.user.getIdToken();
      await exchangeTokenForSession(idToken);
      router.push("/overview");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-up failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignUp() {
    setError(null);
    setLoading(true);
    try {
      const { auth } = getFirebaseClientServices();
      const provider = new GoogleAuthProvider();
      const credential = await signInWithPopup(auth, provider);
      const idToken = await credential.user.getIdToken();
      await exchangeTokenForSession(idToken);
      router.push("/overview");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-up failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard
      title="Accept invitation & sign up"
      subtitle="Invitation-only registration. Use the exact email address invited by your TCU Admin."
      error={error}
    >
      <form onSubmit={handleEmailSignUp} className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="displayName"
            className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]"
          >
            Full name
          </label>
          <input
            id="displayName"
            type="text"
            autoComplete="name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Your full name"
            className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="email"
            className="block text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]"
          >
            Invited work email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@thecreativeunit.in"
            className="mt-1 w-full rounded-lg border border-[var(--border-strong)] px-3 py-2 text-sm focus:border-[var(--focus-ring)] focus:outline-none"
          />
        </div>

        <PasswordInput
          id="password"
          label="Create password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          minLength={8}
          placeholder="Minimum 8 characters"
        />

        <PasswordInput
          id="confirmPassword"
          label="Confirm password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          autoComplete="new-password"
          minLength={8}
        />

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-[var(--tcu-navy)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#08224d] disabled:opacity-60"
        >
          {loading ? "Creating account..." : "Create account"}
        </button>
      </form>

      <div className="my-4 flex items-center gap-3 text-xs text-[var(--text-muted)]">
        <div className="h-px flex-1 bg-[var(--border-subtle)]" />
        <span>or</span>
        <div className="h-px flex-1 bg-[var(--border-subtle)]" />
      </div>

      <button
        type="button"
        onClick={handleGoogleSignUp}
        disabled={loading}
        className="w-full rounded-lg border border-[var(--border-strong)] bg-white px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-60"
      >
        Accept invitation with Google
      </button>

      <p className="mt-5 text-center text-xs text-[var(--text-secondary)]">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-[var(--tcu-blue)] hover:underline">
          Sign in
        </Link>
      </p>
    </AuthCard>
  );
}
