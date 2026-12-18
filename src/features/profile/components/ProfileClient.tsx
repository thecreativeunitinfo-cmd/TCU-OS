"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Mail,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import {
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
} from "firebase/auth";
import { PageHeader } from "@/components/layout/PageHeader";
import { getFirebaseClientServices } from "@/lib/firebase-client/client";
import { formatRoleLabel, type MemberDoc } from "@/types/domain";

function ProfilePasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete?: string;
  placeholder?: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label
        htmlFor={id}
        className="block text-xs font-semibold text-[var(--text-primary)]"
      >
        {label}
      </label>
      <div className="relative mt-1">
        <input
          id={id}
          type={visible ? "text" : "password"}
          required
          minLength={8}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-white py-2 pr-10 pl-3 text-sm text-[var(--text-primary)] focus:border-[var(--focus-ring)] focus:outline-none"
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          className="absolute inset-y-0 right-0 flex items-center px-3 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

export function ProfileClient({
  initialMember,
  email,
  assignedBrandNames,
  authEnabled,
}: {
  initialMember: MemberDoc;
  email: string;
  assignedBrandNames: string[];
  authEnabled: boolean;
}) {
  const router = useRouter();
  const [member, setMember] = useState<MemberDoc>(initialMember);
  const [displayName, setDisplayName] = useState(initialMember.displayName);
  const [specialty, setSpecialty] = useState(initialMember.specialty ?? "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(
    null,
  );

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [securityNotice, setSecurityNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(
    null,
  );

  async function handleProfileSave(e: FormEvent) {
    e.preventDefault();
    setProfileNotice(null);
    setSavingProfile(true);
    try {
      const res = await fetch("/api/v1/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim(),
          specialty: specialty.trim() ? specialty.trim() : null,
        }),
      });
      const json = (await res.json()) as {
        data?: { member: MemberDoc };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setProfileNotice({
          kind: "err",
          text: json.error?.message ?? "Failed to update profile.",
        });
        return;
      }
      setMember(json.data.member);
      setDisplayName(json.data.member.displayName);
      setSpecialty(json.data.member.specialty ?? "");
      setProfileNotice({ kind: "ok", text: "Profile updated successfully." });
      router.refresh();
    } catch {
      setProfileNotice({ kind: "err", text: "Network error while saving profile." });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setSecurityNotice(null);

    if (!authEnabled) {
      setSecurityNotice({
        kind: "err",
        text: "Password changes are disabled while local ENABLE_AUTH=false bypass is active.",
      });
      return;
    }
    if (newPassword.length < 8) {
      setSecurityNotice({ kind: "err", text: "New password must be at least 8 characters." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setSecurityNotice({
        kind: "err",
        text: "New password and confirmation do not match.",
      });
      return;
    }
    if (newPassword === currentPassword) {
      setSecurityNotice({
        kind: "err",
        text: "New password must be different from your current password.",
      });
      return;
    }

    setSavingPassword(true);
    try {
      const { auth } = getFirebaseClientServices();
      const credential = await signInWithEmailAndPassword(auth, email, currentPassword);
      await updatePassword(credential.user, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSecurityNotice({
        kind: "ok",
        text: "Password changed successfully. Use your new password on your next sign-in.",
      });
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === "auth/invalid-credential" || code === "auth/wrong-password") {
        setSecurityNotice({
          kind: "err",
          text: "Current password is incorrect (or this account uses Google Sign-In — use Password Reset Email below).",
        });
      } else {
        setSecurityNotice({
          kind: "err",
          text: err instanceof Error ? err.message : "Could not change password.",
        });
      }
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleSendResetEmail() {
    setSecurityNotice(null);
    if (!authEnabled) {
      setSecurityNotice({
        kind: "err",
        text: "Password reset emails require ENABLE_AUTH=true.",
      });
      return;
    }
    setSendingReset(true);
    try {
      const { auth } = getFirebaseClientServices();
      await sendPasswordResetEmail(auth, email);
      setSecurityNotice({
        kind: "ok",
        text: `Password reset email sent to ${email}.`,
      });
    } catch (err) {
      setSecurityNotice({
        kind: "err",
        text: err instanceof Error ? err.message : "Failed to send password reset email.",
      });
    } finally {
      setSendingReset(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/v1/auth/logout", { method: "POST" });
      try {
        const { auth } = getFirebaseClientServices();
        await signOut(auth);
      } catch {
        // Ignore if client auth wasn't initialized
      }
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account & Security"
        title="My Profile"
        description="Manage your display name, production specialty, password, and active login session."
        actions={
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
          >
            <LogOut className="h-3.5 w-3.5" />
            {loggingOut ? "Signing out..." : "Log Out"}
          </button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left 2/3: Profile Details + Password Security */}
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-xl border border-[var(--border-subtle)] bg-white p-5 shadow-2xs">
            <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
              <UserCheck className="h-4 w-4 text-[var(--tcu-blue)]" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Profile Information
              </h2>
            </div>

            {profileNotice && (
              <div
                className={`mt-4 rounded-lg border px-3 py-2 text-xs font-medium ${
                  profileNotice.kind === "ok"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-rose-200 bg-rose-50 text-rose-700"
                }`}
              >
                {profileNotice.text}
              </div>
            )}

            <form onSubmit={handleProfileSave} className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="profile-display-name"
                    className="block text-xs font-semibold text-[var(--text-primary)]"
                  >
                    Display Name
                  </label>
                  <input
                    id="profile-display-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--focus-ring)] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-specialty"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Specialty / Craft (Optional)
                  </label>
                  <input
                    id="profile-specialty"
                    type="text"
                    maxLength={100}
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    placeholder="e.g. DOP, Reel Editor, Brand Strategist"
                    className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--focus-ring)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  Work Email
                </label>
                <div className="mt-1 flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-secondary)]">
                  <Mail className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  <span>{email}</span>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="rounded-lg bg-[var(--tcu-navy)] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--tcu-navy-hover)] disabled:opacity-60"
                >
                  {savingProfile ? "Saving..." : "Save Profile"}
                </button>
              </div>
            </form>
          </section>

          <section className="rounded-xl border border-[var(--border-subtle)] bg-white p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[var(--tcu-blue)]" />
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Password &amp; Security
                </h2>
              </div>
              <button
                type="button"
                onClick={handleSendResetEmail}
                disabled={sendingReset || !authEnabled}
                className="text-xs font-semibold text-[var(--tcu-blue)] hover:underline disabled:opacity-50"
              >
                {sendingReset ? "Sending email..." : "Send password reset email"}
              </button>
            </div>

            {securityNotice && (
              <div
                className={`mt-4 rounded-lg border px-3 py-2 text-xs font-medium ${
                  securityNotice.kind === "ok"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-rose-200 bg-rose-50 text-rose-700"
                }`}
              >
                {securityNotice.text}
              </div>
            )}

            <form onSubmit={handleChangePassword} className="mt-4 space-y-4">
              <ProfilePasswordField
                id="profile-current-pw"
                label="Current Password"
                value={currentPassword}
                onChange={setCurrentPassword}
                autoComplete="current-password"
                placeholder="Enter current password"
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <ProfilePasswordField
                  id="profile-new-pw"
                  label="New Password"
                  value={newPassword}
                  onChange={setNewPassword}
                  autoComplete="new-password"
                  placeholder="Minimum 8 characters"
                />
                <ProfilePasswordField
                  id="profile-confirm-pw"
                  label="Confirm New Password"
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  autoComplete="new-password"
                  placeholder="Re-enter new password"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingPassword || !authEnabled}
                  className="rounded-lg bg-[var(--tcu-navy)] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--tcu-navy-hover)] disabled:opacity-60"
                >
                  {savingPassword ? "Updating..." : "Update Password"}
                </button>
              </div>
            </form>
          </section>
        </div>

        {/* Right 1/3: Role, Access Scope & Session Card */}
        <div className="space-y-6">
          <section className="rounded-xl border border-[var(--border-subtle)] bg-white p-5 shadow-2xs">
            <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Role &amp; Workspace Access
              </h2>
            </div>

            <dl className="mt-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-[var(--text-muted)]">Role</dt>
                <dd className="rounded bg-[var(--tcu-navy)] px-2 py-0.5 font-semibold text-white">
                  {formatRoleLabel(member.role)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[var(--text-muted)]">Engagement</dt>
                <dd className="font-semibold text-[var(--text-primary)]">
                  {(member.employmentType ?? "IN_HOUSE").replaceAll("_", " ")}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[var(--text-muted)]">Status</dt>
                <dd className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {member.isActive ? "Active" : "Inactive"}
                </dd>
              </div>
            </dl>

            <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                <Briefcase className="h-3.5 w-3.5 text-[var(--tcu-blue)]" />
                <span>Assigned Brands</span>
              </div>
              {member.assignedBrandIds.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  Org-wide scope (no per-brand restriction).
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {assignedBrandNames.map((name) => (
                    <span
                      key={name}
                      className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-primary)]"
                    >
                      {name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-rose-200 bg-rose-50/50 p-5">
            <h2 className="text-sm font-semibold text-rose-950">Sign Out of TCU-OS</h2>
            <p className="mt-1 text-xs leading-relaxed text-rose-800">
              Logging out clears your session cookie and revokes active refresh tokens for security.
            </p>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
            >
              <LogOut className="h-3.5 w-3.5" />
              {loggingOut ? "Signing out..." : "Log Out Now"}
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
