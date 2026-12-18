import type { MemberDoc } from "@/types/domain";

export interface TeamChannelDef {
  id: string;
  name: string;
  description: string;
}

export const DEFAULT_TEAM_CHANNELS: TeamChannelDef[] = [
  { id: "general", name: "#general", description: "Agency-wide updates & announcements" },
  { id: "creative-design", name: "#creative-design", description: "UI/UX, graphics, reels & feedback" },
  { id: "events-tech", name: "#events-tech", description: "Shoots, events, web & tech ops" },
  { id: "hr-announcements", name: "#hr-announcements", description: "HR, onboarding, interns & policies" },
];

export interface TeamMessageDoc {
  id: string;
  organizationId: string;
  channelId: string;
  channelType: "CHANNEL" | "DM";
  senderId: string;
  senderName: string;
  senderRole: string;
  body: string;
  createdAt: string;
}

export interface MeetingDoc {
  id: string;
  organizationId: string;
  title: string;
  agenda?: string;
  roomSlug: string;
  meetingUrl: string;
  startsAt: string;
  durationMinutes: number;
  hostUid: string;
  hostName: string;
  attendeeIds: string[];
  status: "SCHEDULED" | "LIVE" | "ENDED";
  createdAt: string;
}

/** Deterministic 1-on-1 DM channel ID regardless of sender/recipient order. */
export function buildDmChannelId(uidA: string, uidB: string): string {
  const [first, second] = [uidA.trim(), uidB.trim()].sort();
  return `dm:${first}__${second}`;
}

export function isDmChannel(channelId: string): boolean {
  return channelId.startsWith("dm:");
}

export function canAccessChannel(uid: string, channelId: string): boolean {
  if (!channelId) return false;
  if (isDmChannel(channelId)) {
    const parts = channelId.slice(3).split("__");
    return parts.length === 2 && (parts[0] === uid || parts[1] === uid);
  }
  return DEFAULT_TEAM_CHANNELS.some((c) => c.id === channelId);
}

export function buildMeetingRoomSlug(seed: string): string {
  const cleaned = seed
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return `tcu-os-${cleaned || "meeting"}`;
}

export function buildMeetingRoomUrl(roomSlug: string): string {
  return `https://meet.jit.si/${encodeURIComponent(roomSlug)}`;
}

export function getOrgTier(role: MemberDoc["role"]): "LEADERSHIP" | "MANAGEMENT" | "TEAM" {
  if (
    role === "FOUNDER_DIRECTOR" ||
    role === "HR_MANAGER_PR" ||
    role === "OWNER" ||
    role === "ADMIN"
  ) {
    return "LEADERSHIP";
  }
  if (role === "EXECUTIVE_MANAGER" || role === "OPS_MANAGER") {
    return "MANAGEMENT";
  }
  return "TEAM";
}
