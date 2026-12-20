"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { CheckCircle2, Mail, Phone, User } from "lucide-react";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { AuthCard } from "@/components/auth/AuthCard";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { getFirebaseClientServices } from "@/lib/firebase-client/client";
import {
  ApprovalRequiredError,
  exchangeTokenForSession,
} from "@/lib/firebase-client/session-exchange";
import {
  EMPLOYMENT_TYPES,
  PRIMARY_TCU_ROLES,
  formatRoleLabel,
  type EmploymentType,
  type Role,
} from "@/types/domain";

export function SignupClient({
  initialEmail = "",
  approvalRequired = false,
}: {
  initialEmail?: string;
  approvalRequired?: boolean;
}) {
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState(initialEmail);
  const [phone, setPhone] = useState("");
  const [designation, setDesignation] = useState("");
  const [requestedRole, setRequestedRole] = useState<Role>("UI_UX_GRAPHIC_DESIGNER");
  const [employmentType, setEmploymentType] = useState<EmploymentType>("IN_HOUSE");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleRequestAccess(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/request-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim(),
          email: email.trim(),
          password,
          ...(phone.trim() ? { phone: phone.trim() } : {}),
          ...(designation.trim() ? { designation: designation.trim() } : {}),
          requestedRole,
          employmentType,
        }),
      });

      const payload = (await res.json()) as {
        error?: { message?: string };
      };
      if (!res.ok) {
        throw new Error(payload.error?.message || "Unable to submit access request.");
      }

      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit request.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleRequest() {
    setError(null);
    setLoading(true);
    try {
      const { auth } = getFirebaseClientServices();
      const provider = new GoogleAuthProvider();
      const credential = await signInWithPopup(auth, provider);
      const idToken = await credential.user.getIdToken();

      try {
        await exchangeTokenForSession(idToken);
        window.location.assign("/overview");
        return;
      } catch (sessionErr) {
        if (!(sessionErr instanceof ApprovalRequiredError)) throw sessionErr;
      }

      const res = await fetch("/api/v1/auth/request-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idToken,
          displayName:
            displayName.trim() ||
            credential.user.displayName ||
            (credential.user.email?.split("@")[0] ?? "Team Member"),
          email: credential.user.email || email.trim(),
          ...(phone.trim() ? { phone: phone.trim() } : {}),
          ...(designation.trim() ? { designation: designation.trim() } : {}),
          requestedRole,
          employmentType,
        }),
      });
      const payload = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(payload.error?.message || "Unable to submit access request.");
      }
      setEmail(credential.user.email || email);
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google request failed.");
    } finally {
      setLoading(false);
    }
  }

  if (submitted) {
    return (
      <AuthCard
        title="Pending Approval"
        subtitle="Your details have been submitted to The Creative Unit Admins."
        error={null}
      >
        <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
          <p className="mt-2 text-sm font-semibold text-emerald-950">
            Access request sent
          </p>
          <p className="mt-1 text-xs leading-relaxed text-emerald-900">
            We notified the Owners/Admins about <strong>{email}</strong>. Once approved, you can
            sign in and access TCU-OS.
          </p>
        </div>
        <div className="mt-5 text-center">
          <Link
            href="/login"
            className="inline-flex w-full items-center justify-center rounded-lg bg-[var(--tcu-navy)] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[var(--tcu-navy-hover)]"
          >
            Back to Sign In
          </Link>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Request Access"
      subtitle={
        approvalRequired
          ? "Your account isn't approved yet. Submit your details for Admin approval."
          : "Submit your details — an Owner or Admin must approve before you can sign in."
      }
      error={error}
      notice={
        approvalRequired
          ? "We couldn't find an approved member profile for this login. Complete the form below so an Admin can approve your access."
          : null
      }
    >
      <form onSubmit={handleRequestAccess} className="mt-4 space-y-2.5">
        <div>
          <label
            htmlFor="displayName"
            className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
          >
            Full name
          </label>
          <div className="relative">
            <User
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
            />
            <input
              id="displayName"
              type="text"
              required
              minLength={2}
              autoComplete="name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="your full name"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-2 pr-4 pl-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--focus-ring)] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="email"
              className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
            >
              Email
            </label>
            <div className="relative">
              <Mail
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
              />
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-2 pr-3 pl-8 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--focus-ring)] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label
              htmlFor="phone"
              className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
            >
              Phone (optional)
            </label>
            <div className="relative">
              <Phone
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
              />
              <input
                id="phone"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-2 pr-3 pl-8 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--focus-ring)] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="role"
              className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
            >
              Role
            </label>
            <select
              id="role"
              value={requestedRole}
              onChange={(e) => setRequestedRole(e.target.value as Role)}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--focus-ring)] focus:bg-white focus:outline-none"
            >
              {PRIMARY_TCU_ROLES.map((r) => (
                <option key={r} value={r}>
                  {formatRoleLabel(r)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="employment"
              className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
            >
              Type
            </label>
            <select
              id="employment"
              value={employmentType}
              onChange={(e) => setEmploymentType(e.target.value as EmploymentType)}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--focus-ring)] focus:bg-white focus:outline-none"
            >
              {EMPLOYMENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t === "IN_HOUSE" ? "In-House" : t === "INTERN" ? "Intern" : "Freelance"}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="designation"
            className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
          >
            Designation (optional)
          </label>
          <input
            id="designation"
            type="text"
            value={designation}
            onChange={(e) => setDesignation(e.target.value)}
            placeholder="e.g. Graphic Designer, Full Stack Intern"
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--focus-ring)] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          <PasswordInput
            id="password"
            label="Password"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            minLength={8}
            placeholder="min 8 chars"
          />
          <PasswordInput
            id="confirmPassword"
            label="Confirm"
            value={confirmPassword}
            onChange={setConfirmPassword}
            autoComplete="new-password"
            minLength={8}
            placeholder="repeat"
          />
        </div>

        <div className="pt-1">
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[var(--tcu-navy)] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[var(--tcu-navy-hover)] disabled:opacity-60"
          >
            {loading ? "Submitting request..." : "Submit for Admin Approval"}
          </button>
        </div>
      </form>

      <div className="mt-3.5 flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={handleGoogleRequest}
          disabled={loading}
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-white px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-canvas)] disabled:opacity-60"
        >
          Request Access with Google
        </button>

        <p className="text-center text-xs font-medium text-[var(--text-secondary)]">
          Already approved?{" "}
          <Link href="/login" className="font-bold text-[var(--tcu-blue)] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </AuthCard>
  );
}
