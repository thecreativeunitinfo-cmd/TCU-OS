import { describe, expect, it } from "vitest";
import { isAuthEnabled, isAuthTemporarilyDisabled } from "@/server/auth/auth-flag";

describe("auth activation flag", () => {
  it("enables login by default and allows opt-out only in non-production", () => {
    expect(isAuthEnabled({ NODE_ENV: "development" })).toBe(true);
    expect(isAuthEnabled({ NODE_ENV: "development", ENABLE_AUTH: "true" })).toBe(true);
    expect(isAuthEnabled({ NODE_ENV: "development", ENABLE_AUTH: "false" })).toBe(false);
    expect(isAuthTemporarilyDisabled({ NODE_ENV: "development", ENABLE_AUTH: "false" })).toBe(true);
  });

  it("always enforces login in production regardless of ENABLE_AUTH", () => {
    expect(isAuthEnabled({ NODE_ENV: "production", ENABLE_AUTH: "false" })).toBe(true);
    expect(isAuthTemporarilyDisabled({ NODE_ENV: "production", ENABLE_AUTH: "false" })).toBe(false);
  });
});
