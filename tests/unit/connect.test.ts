import { describe, expect, it } from "vitest";
import {
  buildDmChannelId,
  canAccessChannel,
  getOrgTier,
} from "@/features/connect/services/connect";

describe("connect helpers (org chart & messaging)", () => {
  it("builds deterministic DM channel IDs regardless of order", () => {
    expect(buildDmChannelId("user-b", "user-a")).toBe("dm:user-a__user-b");
    expect(buildDmChannelId("user-a", "user-b")).toBe("dm:user-a__user-b");
  });

  it("enforces participant access on DM channels and allowlists team channels", () => {
    const dm = buildDmChannelId("alice", "bob");
    expect(canAccessChannel("alice", dm)).toBe(true);
    expect(canAccessChannel("bob", dm)).toBe(true);
    expect(canAccessChannel("eve", dm)).toBe(false);

    expect(canAccessChannel("alice", "general")).toBe(true);
    expect(canAccessChannel("alice", "creative-design")).toBe(true);
    expect(canAccessChannel("alice", "unknown-channel")).toBe(false);
  });

  it("groups official TCU roles into the right Org Chart tiers", () => {
    expect(getOrgTier("FOUNDER_DIRECTOR")).toBe("LEADERSHIP");
    expect(getOrgTier("HR_MANAGER_PR")).toBe("LEADERSHIP");
    expect(getOrgTier("EXECUTIVE_MANAGER")).toBe("MANAGEMENT");
    expect(getOrgTier("EVENT_FULLSTACK_DEV")).toBe("TEAM");
    expect(getOrgTier("UI_UX_GRAPHIC_DESIGNER")).toBe("TEAM");
  });
});
