/**
 * Authentication is active by default.
 * Only non-production environments may opt out explicitly via ENABLE_AUTH=false.
 */
export function isAuthEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.NODE_ENV === "production") {
    return true;
  }
  return env.ENABLE_AUTH !== "false";
}

export function isAuthTemporarilyDisabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return !isAuthEnabled(env);
}
