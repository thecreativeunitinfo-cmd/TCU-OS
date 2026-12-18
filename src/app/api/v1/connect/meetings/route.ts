import { NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { handleApiError, ok, okList } from "@/lib/api/response";
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import {
  buildMeetingRoomSlug,
  buildMeetingRoomUrl,
  type MeetingDoc,
} from "@/features/connect/services/connect";
import { createNotifications } from "@/features/notifications/services/notification-writer";

const createMeetingSchema = z.object({
  title: z.string().trim().min(2).max(120),
  agenda: z.string().trim().max(1000).optional(),
  startsAt: z.string().trim().min(1).optional(),
  durationMinutes: z.number().int().min(5).max(480).default(30),
  attendeeIds: z.array(z.string().trim().min(1)).max(50).default([]),
  instant: z.boolean().default(false),
});

export async function GET() {
  try {
    const ctx = await requireSession();
    const snap = await orgCollection("meetings", ctx.orgId).get();
    const meetings = snap.docs
      .map((d) => d.data() as MeetingDoc)
      .sort((a, b) => b.startsAt.localeCompare(a.startsAt))
      .slice(0, 50);

    return okList(meetings);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const input = createMeetingSchema.parse(await req.json());

    const nowIso = new Date().toISOString();
    const shortId = randomBytes(4).toString("hex");
    const roomSlug = buildMeetingRoomSlug(`${input.title}-${shortId}`);
    const ref = orgCollection("meetings", ctx.orgId).doc();

    const meeting: MeetingDoc = {
      id: ref.id,
      organizationId: ctx.orgId,
      title: input.title,
      ...(input.agenda ? { agenda: input.agenda } : {}),
      roomSlug,
      meetingUrl: buildMeetingRoomUrl(roomSlug),
      startsAt: input.instant || !input.startsAt ? nowIso : input.startsAt,
      durationMinutes: input.durationMinutes,
      hostUid: ctx.uid,
      hostName: ctx.member.displayName,
      attendeeIds: Array.from(new Set(input.attendeeIds)),
      status: input.instant ? "LIVE" : "SCHEDULED",
      createdAt: nowIso,
    };

    await ref.set(meeting);

    // Notify invited teammates via in-app alert system
    const drafts = meeting.attendeeIds
      .filter((uid) => uid !== ctx.uid)
      .map((userId) => ({
        userId,
        type: "SYSTEM" as const,
        title: input.instant
          ? `${ctx.member.displayName} started a video call`
          : `Meeting scheduled: ${meeting.title}`,
        message: meeting.agenda || `Hosted by ${ctx.member.displayName}`,
        linkHref: `/people/connect?tab=meetings&room=${encodeURIComponent(meeting.roomSlug)}`,
        dedupeKey: `meeting_${meeting.id}_${userId}`,
      }));
    await createNotifications(drafts, ctx.orgId).catch((err) => {
      console.warn("[MEETING_ALERT]", err instanceof Error ? err.message : err);
    });

    return ok(meeting, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
