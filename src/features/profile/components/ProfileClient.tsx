"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  Calendar,
  Camera,
  Check,
  Copy,
  Crop,
  Eye,
  EyeOff,
  LogOut,
  Mail,
  Pencil,
  Phone,
  Shield,
  Sparkles,
  Trash2,
  User,
} from "lucide-react";
import {
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
} from "firebase/auth";
import { ModalDialog } from "@/components/ui/ModalDialog";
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
    <div className="min-w-0">
      <label
        htmlFor={id}
        className="block text-xs font-medium text-[var(--text-secondary)]"
      >
        {label}
      </label>
      <div className="relative mt-1.5">
        <input
          id={id}
          type={visible ? "text" : "password"}
          required
          minLength={8}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-xl border border-[var(--border-subtle)] bg-white py-2.5 pr-10 pl-3.5 text-sm text-[var(--text-primary)] transition placeholder:text-[var(--text-muted)] focus:border-[var(--focus-ring)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]/10"
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          className="absolute inset-y-0 right-0 flex items-center px-3 text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

function drawAvatarFrame(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  size: number,
  zoom: number,
  offsetX: number,
  offsetY: number,
) {
  const baseScale = Math.max(size / img.width, size / img.height);
  const scale = baseScale * zoom;
  const drawW = img.width * scale;
  const drawH = img.height * scale;
  const dx = (size - drawW) / 2 + (offsetX / 100) * ((drawW - size) / 2);
  const dy = (size - drawH) / 2 + (offsetY / 100) * ((drawH - size) / 2);

  ctx.fillStyle = "#0F172A";
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, dx, dy, drawW, drawH);
}

function renderCroppedAvatar(
  src: string,
  zoom: number,
  offsetX: number,
  offsetY: number,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onerror = () => reject(new Error("Invalid image file."));
    img.onload = () => {
      const size = 256;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("Canvas not available."));
      drawAvatarFrame(ctx, img, size, zoom, offsetX, offsetY);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.src = src;
  });
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  return (name || "TC").slice(0, 2).toUpperCase();
}

function formatJoinedDate(iso?: string): string {
  if (!iso) return "Team Member";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Team Member";
  return `Joined ${d.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  })}`;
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
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [member, setMember] = useState<MemberDoc>(initialMember);
  const [isEditing, setIsEditing] = useState(false);
  const [displayName, setDisplayName] = useState(initialMember.displayName);
  const [specialty, setSpecialty] = useState(initialMember.specialty ?? "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPhoto, setSavingPhoto] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [cropZoom, setCropZoom] = useState(1);
  const [cropOffsetX, setCropOffsetX] = useState(0);
  const [cropOffsetY, setCropOffsetY] = useState(0);
  const dragRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cropImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!cropSrc) {
      cropImgRef.current = null;
      return;
    }
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      cropImgRef.current = img;
      const canvas = previewCanvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (canvas && ctx) {
        drawAvatarFrame(ctx, img, canvas.width, cropZoom, cropOffsetX, cropOffsetY);
      }
    };
    img.src = cropSrc;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cropSrc]);

  useEffect(() => {
    const img = cropImgRef.current;
    const canvas = previewCanvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (img && canvas && ctx) {
      drawAvatarFrame(ctx, img, canvas.width, cropZoom, cropOffsetX, cropOffsetY);
    }
  }, [cropZoom, cropOffsetX, cropOffsetY]);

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

  async function handleCopyEmail() {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  }

  async function handlePhotoSelected(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setProfileNotice({ kind: "err", text: "Please choose a PNG, JPEG, or WebP image." });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setProfileNotice({ kind: "err", text: "Image must be 5 MB or smaller." });
      return;
    }
    setProfileNotice(null);
    const reader = new FileReader();
    reader.onload = () => {
      setCropSrc(String(reader.result));
      setCropZoom(1);
      setCropOffsetX(0);
      setCropOffsetY(0);
    };
    reader.readAsDataURL(file);
  }

  function openAdjustExisting() {
    if (!member.photoUrl) return;
    setCropSrc(member.photoUrl);
    setCropZoom(1);
    setCropOffsetX(0);
    setCropOffsetY(0);
  }

  async function handleSaveCroppedPhoto() {
    if (!cropSrc) return;
    setProfileNotice(null);
    setSavingPhoto(true);
    try {
      const dataUrl = await renderCroppedAvatar(cropSrc, cropZoom, cropOffsetX, cropOffsetY);
      const res = await fetch("/api/v1/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photoUrl: dataUrl }),
      });
      const json = (await res.json()) as {
        data?: { member: MemberDoc };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        throw new Error(json.error?.message || "Failed to update profile picture.");
      }
      setMember(json.data.member);
      setCropSrc(null);
      setProfileNotice({ kind: "ok", text: "Profile picture updated." });
      router.refresh();
    } catch (err) {
      setProfileNotice({
        kind: "err",
        text: err instanceof Error ? err.message : "Failed to update profile picture.",
      });
    } finally {
      setSavingPhoto(false);
    }
  }

  async function handleRemovePhoto() {
    setProfileNotice(null);
    setSavingPhoto(true);
    try {
      const res = await fetch("/api/v1/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photoUrl: null }),
      });
      const json = (await res.json()) as {
        data?: { member: MemberDoc };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        throw new Error(json.error?.message || "Failed to remove profile picture.");
      }
      setMember(json.data.member);
      setProfileNotice({ kind: "ok", text: "Profile picture removed." });
      router.refresh();
    } catch (err) {
      setProfileNotice({
        kind: "err",
        text: err instanceof Error ? err.message : "Failed to remove profile picture.",
      });
    } finally {
      setSavingPhoto(false);
    }
  }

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
      setIsEditing(false);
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

  const roleLabel = formatRoleLabel(member.role);
  const engagementLabel = (member.employmentType ?? "IN_HOUSE")
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <div className="space-y-6">
      {/* Clean Page Header matching reference */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[24px] font-semibold tracking-[-0.03em] text-[var(--text-primary)]">
            My Profile
          </h1>
          <p className="mt-0.5 text-[13.5px] text-[var(--text-secondary)]">
            Manage your personal information
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (isEditing) {
              setDisplayName(member.displayName);
              setSpecialty(member.specialty ?? "");
              setIsEditing(false);
            } else {
              setIsEditing(true);
            }
          }}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1E293B]"
        >
          {isEditing ? (
            "Cancel Edit"
          ) : (
            <>
              <Pencil className="h-3.5 w-3.5" />
              Edit Profile
            </>
          )}
        </button>
      </div>

      {/* Hidden photo file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handlePhotoSelected}
        className="hidden"
      />

      {profileNotice && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            profileNotice.kind === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-[#E6C7CA] bg-[#F8ECEC] text-[#8C2F39]"
          }`}
        >
          {profileNotice.text}
        </div>
      )}

      {/* Single Unified Profile Card */}
      <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-white shadow-[var(--shadow-card)]">
        {/* Pastel Gradient Banner Band */}
        <div className="relative overflow-hidden bg-gradient-to-r from-[#DCECF7] via-[#EFE7F7] to-[#DFB6F2] px-6 py-7 sm:px-8 sm:py-8">
          {/* Subtle decorative angled glass shapes on the right */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -bottom-14 h-44 w-44 rotate-[24deg] rounded-2xl border border-white/60 bg-white/25 backdrop-blur-[2px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-14 -bottom-20 h-36 w-36 rotate-[24deg] rounded-2xl border border-white/50 bg-white/20"
          />

          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-5">
              {/* Circular Avatar */}
              <div className="relative shrink-0">
                {member.photoUrl ? (
                  <Image
                    src={member.photoUrl}
                    alt={member.displayName}
                    width={84}
                    height={84}
                    unoptimized
                    className="h-20 w-20 rounded-full object-cover ring-4 ring-white/90 shadow-sm sm:h-[84px] sm:w-[84px]"
                  />
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#0F172A] text-xl font-bold tracking-tight text-white ring-4 ring-white/90 shadow-sm sm:h-[84px] sm:w-[84px]">
                    {getInitials(member.displayName)}
                  </div>
                )}
                <button
                  type="button"
                  disabled={savingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                  title={member.photoUrl ? "Change profile photo" : "Add profile photo"}
                  aria-label={member.photoUrl ? "Change profile photo" : "Add profile photo"}
                  className="absolute right-0 bottom-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#0F172A] text-white shadow-sm transition hover:bg-[#25547E] disabled:opacity-60"
                >
                  <Camera className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Identity text */}
              <div className="min-w-0">
                <h2 className="truncate text-xl font-semibold tracking-[-0.02em] text-[#0F172A] sm:text-2xl">
                  {member.displayName}
                </h2>
                <p className="mt-0.5 truncate text-sm font-medium text-[#334155]">
                  {roleLabel}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569]">
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-[#64748B]" />
                    <span className="truncate">{email}</span>
                    <button
                      type="button"
                      onClick={() => void handleCopyEmail()}
                      title="Copy email"
                      className="inline-flex shrink-0 items-center rounded p-0.5 text-[#64748B] transition hover:text-[#0F172A]"
                    >
                      {copiedEmail ? (
                        <Check className="h-3 w-3 text-[#2E6F5E]" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 shrink-0 text-[#64748B]" />
                    <span>{formatJoinedDate(member.createdAt)}</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Subtle photo actions */}
            <div className="flex flex-wrap items-center gap-2">
              {member.photoUrl ? (
                <>
                  <button
                    type="button"
                    disabled={savingPhoto}
                    onClick={openAdjustExisting}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/70 bg-white/75 px-3 py-1.5 text-xs font-medium text-[#0F172A] backdrop-blur-xs transition hover:bg-white disabled:opacity-60"
                  >
                    <Crop className="h-3.5 w-3.5" />
                    Adjust
                  </button>
                  <button
                    type="button"
                    disabled={savingPhoto}
                    onClick={handleRemovePhoto}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/70 bg-white/75 px-3 py-1.5 text-xs font-medium text-[#8C2F39] backdrop-blur-xs transition hover:bg-white disabled:opacity-60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={savingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/70 bg-white/80 px-3 py-1.5 text-xs font-medium text-[#0F172A] backdrop-blur-xs transition hover:bg-white disabled:opacity-60"
                >
                  <Camera className="h-3.5 w-3.5" />
                  {savingPhoto ? "Saving..." : "Add Photo"}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Section 1: Personal Information */}
        <form onSubmit={handleProfileSave} className="px-6 py-7 sm:px-8">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
              Personal Information
            </h3>
            {isEditing ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDisplayName(member.displayName);
                    setSpecialty(member.specialty ?? "");
                    setIsEditing(false);
                  }}
                  className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-subtle)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="rounded-lg bg-[#0F172A] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#25547E] disabled:opacity-60"
                >
                  {savingProfile ? "Saving..." : "Save Changes"}
                </button>
              </div>
            ) : null}
          </div>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            {/* Full Name */}
            <div className="min-w-0">
              <label
                htmlFor="profile-display-name"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Full Name
              </label>
              <div className="relative mt-1.5">
                <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  id="profile-display-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  disabled={!isEditing}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-white py-2.5 pr-3.5 pl-10 text-sm text-[var(--text-primary)] transition disabled:cursor-default disabled:bg-white disabled:text-[var(--text-primary)] focus:border-[var(--focus-ring)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]/10"
                />
              </div>
            </div>

            {/* Email Address */}
            <div className="min-w-0">
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Email Address
              </label>
              <div className="mt-1.5 flex min-w-0 items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-white px-3.5 py-2.5 text-sm text-[var(--text-primary)]">
                <Mail className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                <span className="truncate">{email}</span>
              </div>
            </div>

            {/* Phone Number */}
            <div className="min-w-0">
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Phone Number
              </label>
              <div className="mt-1.5 flex min-w-0 items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-white px-3.5 py-2.5 text-sm text-[var(--text-primary)]">
                <Phone className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                <span className={member.phone ? "truncate tabular-nums" : "text-[var(--text-muted)]"}>
                  {member.phone || "Not provided"}
                </span>
              </div>
            </div>

            {/* Specialty / Craft */}
            <div className="min-w-0">
              <label
                htmlFor="profile-specialty"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Specialty / Craft
              </label>
              <div className="relative mt-1.5">
                <Sparkles className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  id="profile-specialty"
                  type="text"
                  maxLength={100}
                  disabled={!isEditing}
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  placeholder="e.g. DOP, Reel Editor, Strategist"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-white py-2.5 pr-3.5 pl-10 text-sm text-[var(--text-primary)] transition placeholder:text-[var(--text-muted)] disabled:cursor-default disabled:bg-white disabled:text-[var(--text-primary)] focus:border-[var(--focus-ring)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]/10"
                />
              </div>
            </div>

            {/* Engagement / Department */}
            <div className="min-w-0">
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Engagement Type
              </label>
              <div className="mt-1.5 flex min-w-0 items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-3.5 py-2.5 text-sm text-[var(--text-secondary)]">
                <Briefcase className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                <span className="truncate">{engagementLabel}</span>
              </div>
            </div>

            {/* Role */}
            <div className="min-w-0">
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Role
              </label>
              <div className="mt-1.5 flex min-w-0 items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-3.5 py-2.5 text-sm text-[var(--text-secondary)]">
                <Shield className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                <span className="truncate">{roleLabel}</span>
              </div>
            </div>
          </div>
        </form>

        {/* Section 2: Workspace Access */}
        <div className="border-t border-[var(--border-subtle)] px-6 py-7 sm:px-8">
          <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
            Workspace Access
          </h3>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div className="min-w-0">
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Account Status
              </label>
              <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-white px-3.5 py-2.5 text-sm font-medium text-[var(--text-primary)]">
                <span
                  className={`h-2 w-2 rounded-full ${
                    member.isActive ? "bg-[#2E6F5E]" : "bg-amber-500"
                  }`}
                />
                {member.isActive ? "Active" : "Inactive"}
              </div>
            </div>

            <div className="min-w-0">
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Assigned Brands
              </label>
              <div className="mt-1.5 rounded-xl border border-[var(--border-subtle)] bg-white px-3.5 py-2.5 text-sm text-[var(--text-secondary)]">
                {member.assignedBrandIds.length === 0 ? (
                  <span>Org-wide access (all brands)</span>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {assignedBrandNames.map((name) => (
                      <span
                        key={name}
                        className="rounded-md bg-[var(--bg-canvas)] px-2 py-0.5 text-xs font-medium text-[var(--text-primary)]"
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Section 3: Password & Security */}
        <div className="border-t border-[var(--border-subtle)] px-6 py-7 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
              Password &amp; Security
            </h3>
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
              className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                securityNotice.kind === "ok"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-[#E6C7CA] bg-[#F8ECEC] text-[#8C2F39]"
              }`}
            >
              {securityNotice.text}
            </div>
          )}

          <form onSubmit={handleChangePassword} className="mt-5 space-y-4">
            <div className="grid gap-5 sm:grid-cols-3">
              <ProfilePasswordField
                id="profile-current-pw"
                label="Current Password"
                value={currentPassword}
                onChange={setCurrentPassword}
                autoComplete="current-password"
                placeholder="Enter current password"
              />
              <ProfilePasswordField
                id="profile-new-pw"
                label="New Password"
                value={newPassword}
                onChange={setNewPassword}
                autoComplete="new-password"
                placeholder="Min 8 characters"
              />
              <ProfilePasswordField
                id="profile-confirm-pw"
                label="Confirm New Password"
                value={confirmPassword}
                onChange={setConfirmPassword}
                autoComplete="new-password"
                placeholder="Re-enter password"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6C7CA] bg-white px-3.5 py-2 text-xs font-semibold text-[#8C2F39] transition hover:bg-[#F8ECEC] disabled:opacity-60"
              >
                <LogOut className="h-3.5 w-3.5" />
                {loggingOut ? "Signing out..." : "Log Out"}
              </button>

              <button
                type="submit"
                disabled={savingPassword || !authEnabled}
                className="rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#25547E] disabled:opacity-60"
              >
                {savingPassword ? "Updating..." : "Update Password"}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Portal-based Avatar Crop & Resize Modal */}
      <ModalDialog
        open={Boolean(cropSrc)}
        onClose={() => {
          if (!savingPhoto) setCropSrc(null);
        }}
        title="Adjust Profile Picture"
        description="Drag the image or use the sliders to zoom and center your photo."
      >
        <div
          className="relative mx-auto h-56 w-56 cursor-grab touch-none overflow-hidden rounded-full border-2 border-[var(--tcu-blue)] bg-[#0F172A] select-none active:cursor-grabbing"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            dragRef.current = {
              x: e.clientX,
              y: e.clientY,
              ox: cropOffsetX,
              oy: cropOffsetY,
            };
          }}
          onPointerMove={(e) => {
            if (!dragRef.current) return;
            const dx = e.clientX - dragRef.current.x;
            const dy = e.clientY - dragRef.current.y;
            setCropOffsetX(Math.max(-100, Math.min(100, Math.round(dragRef.current.ox + dx))));
            setCropOffsetY(Math.max(-100, Math.min(100, Math.round(dragRef.current.oy + dy))));
          }}
          onPointerUp={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
            dragRef.current = null;
          }}
          onPointerCancel={() => {
            dragRef.current = null;
          }}
        >
          <canvas
            ref={previewCanvasRef}
            width={256}
            height={256}
            className="h-full w-full"
          />
        </div>

        <div className="mt-4 space-y-2.5 text-xs">
          <label className="block">
            <div className="mb-1 flex justify-between text-[11px] text-[var(--text-secondary)]">
              <span>Zoom</span>
              <span className="font-medium tabular-nums">{cropZoom.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min={1}
              max={3}
              step={0.05}
              value={cropZoom}
              onChange={(e) => setCropZoom(Number(e.target.value))}
              className="w-full accent-[#0F172A]"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-[11px] text-[var(--text-secondary)]">
                Horizontal
              </span>
              <input
                type="range"
                min={-100}
                max={100}
                value={cropOffsetX}
                onChange={(e) => setCropOffsetX(Number(e.target.value))}
                className="w-full accent-[#0F172A]"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] text-[var(--text-secondary)]">
                Vertical
              </span>
              <input
                type="range"
                min={-100}
                max={100}
                value={cropOffsetY}
                onChange={(e) => setCropOffsetY(Number(e.target.value))}
                className="w-full accent-[#0F172A]"
              />
            </label>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setCropZoom(1);
              setCropOffsetX(0);
              setCropOffsetY(0);
            }}
            className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            Reset
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={savingPhoto}
              onClick={() => setCropSrc(null)}
              className="rounded-xl border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={savingPhoto}
              onClick={handleSaveCroppedPhoto}
              className="rounded-xl bg-[#0F172A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#25547E] disabled:opacity-60"
            >
              {savingPhoto ? "Saving…" : "Save Photo"}
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
