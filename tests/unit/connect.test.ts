import { describe, expect, it } from "vitest";
import {
  buildDmChannelId,
  buildMeetingRoomSlug,
  buildMeetingRoomUrl,
  canAccessChannel,
  getOrgTier,
} from "@/features/connect/services/connect";

describe("connect helpers (org chart, messaging, video meetings)", () => {
  it("builds deterministic sorted DM channel IDs", () => {
    expect(buildDmChannelId("user-b", "user-a")).toBe("dm:user-a__user-b");
    expect(buildDmChannelId("user-a", "user-b")).toBe("dm:user-a__user-b");
  });

  it("enforces channel & DM participant access strictly", () => {
    expect(canAccessChannel("user-a", "general")).toBe(true);
    expect(canAccessChannel("user-a", "creative-design")).toBe(true);
    expect(canAccessChannel("user-a", "unknown-channel")).toBe(false);

    const dmId = buildDmChannelId("user-a", "user-b");
    expect(canAccessChannel("user-a", dmId)).toBe(true);
    expect(canAccessChannel("user-b", dmId)).toBe(true);
    expect(canAccessChannel("user-c", dmId)).toBe(false);
  });

  it("builds safe Jitsi Meet room URLs", () => {
    const slug = buildMeetingRoomSlug("Weekly Design Sync! 123");
    expect(slug).toBe("tcu-os-weekly-design-sync-123");
    expect(buildMeetingRoomUrl(slug)).toBe(`https://meet.jit.si/${slug}`);
  });

  it("maps TCU roles into Org Chart tiers", () => {
    expect(getOrgTier("FOUNDER_DIRECTOR")).toBe("LEADERSHIP");
    expect(getOrgTier("HR_MANAGER_PR")).toBe("LEADERSHIP");
    expect(getOrgTier("EXECUTIVE_MANAGER")).toBe("MANAGEMENT");
    expect(getOrgTier("EVENT_FULLSTACK_DEV")).toBe("TEAM");
    expect(getOrgTier("UI_UX_GRAPHIC_DESIGNER")).toBe("TEAM");
  });
});
