/**
 * Converts raw Firestore, Firebase Auth, gRPC, or network error messages into
 * calm, non-technical copy suitable for end users.
 */
const TECH_NOISE_PATTERN =
  /firestore|firebase|grpc|protobuf|failed_precondition|requires an index|permission_denied|permission-denied|resource_exhausted|deadline_exceeded|unavailable|unauthenticated|already_exists|econnreset|enotfound|etimedout|auth\/[a-z-]+|organizations\/|collection\(|query requires|invalid-argument/i;

export function toFriendlyErrorMessage(
  err: unknown,
  fallback = "Something didn't go through right now. Please try again in a moment.",
): string {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code ?? "").toLowerCase()
      : "";
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === "string"
        ? err
        : "";
  const haystack = `${code} ${raw}`.toLowerCase();

  // Firebase Auth friendly messages
  if (
    haystack.includes("auth/invalid-credential") ||
    haystack.includes("auth/wrong-password") ||
    haystack.includes("auth/user-not-found")
  ) {
    return "That email or password doesn't match our records. Please try again or reset your password.";
  }
  if (haystack.includes("auth/email-already-in-use")) {
    return "An account with this email already exists. Try signing in instead.";
  }
  if (haystack.includes("auth/weak-password")) {
    return "Please choose a stronger password (at least 8 characters).";
  }
  if (haystack.includes("auth/invalid-email")) {
    return "Please enter a valid email address.";
  }
  if (haystack.includes("auth/too-many-requests")) {
    return "Too many quick attempts. Please wait a couple of minutes and try again.";
  }
  if (haystack.includes("auth/popup-closed-by-user")) {
    return "The Google sign-in window was closed before finishing. Please try again.";
  }
  if (haystack.includes("auth/unauthorized-domain")) {
    return "Sign-in isn't enabled on this web address yet. Please contact your Admin.";
  }
  if (haystack.includes("auth/user-disabled")) {
    return "This account has been paused. Please reach out to your Admin to restore access.";
  }
  if (haystack.includes("auth/network-request-failed")) {
    return "Couldn't reach the sign-in service. Please check your internet connection and try again.";
  }

  // Firestore / database friendly messages
  if (
    haystack.includes("requires an index") ||
    haystack.includes("failed_precondition") ||
    haystack.includes("failed-precondition")
  ) {
    return "We're still getting this view ready. Please try again in a moment.";
  }
  if (
    haystack.includes("permission_denied") ||
    haystack.includes("permission-denied") ||
    haystack.includes("missing or insufficient permissions")
  ) {
    return "You don't have permission to do that yet. Please ask an Admin if you need access.";
  }
  if (
    haystack.includes("unavailable") ||
    haystack.includes("deadline_exceeded") ||
    haystack.includes("deadline-exceeded") ||
    haystack.includes("econnreset") ||
    haystack.includes("etimedout") ||
    haystack.includes("enotfound")
  ) {
    return "Connection seems a little slow right now. Please check your internet and try again.";
  }
  if (
    haystack.includes("resource_exhausted") ||
    haystack.includes("resource-exhausted") ||
    haystack.includes("quota")
  ) {
    return "The workspace is briefly busy. Please wait a moment and try again.";
  }
  if (haystack.includes("already_exists") || haystack.includes("already-exists")) {
    return "That entry already exists. Please refresh the page to see the latest update.";
  }
  if (haystack.includes("not_found") || haystack.includes("not-found")) {
    return "We couldn't find that item — it may have been moved or removed.";
  }

  // Never leak raw technical/database wording to end users
  if (!raw || TECH_NOISE_PATTERN.test(raw)) {
    return fallback;
  }

  return raw;
}
