import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { hashShareToken } from "@/features/approvals/services/client-share-links";

describe("client share link token hashing", () => {
  it("produces deterministic SHA-256 hex hashes without storing raw tokens", () => {
    const raw = "sample-secret-share-token-abc123";
    const h1 = hashShareToken(raw);
    const h2 = hashShareToken(raw);
    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[a-f0-9]{64}$/);
    expect(h1).not.toContain(raw);
  });
});
