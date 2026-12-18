import { NextRequest } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { requireSession } from "@/server/auth/session";
import { orgSubDoc } from "@/server/firebase-admin/admin";
import { isAdminRole } from "@/types/domain";
import type { MeetingDoc } from "@/features/connect/services/connect";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ meetingId: string }> },
) {
  try {
    const ctx = await requireSession();
    const { meetingId } = await context.params;
    const ref = orgSubDoc("meetings", meetingId, ctx.orgId);
    const snap = await ref.get();
    if (!snap.exists) {
      throw new AppError(404, "NOT_FOUND", "Meeting not found.");
    }

    const meeting = snap.data() as MeetingDoc;
    if (meeting.hostUid !== ctx.uid && !isAdminRole(ctx.member.role)) {
      throw new AppError(403, "FORBIDDEN", "Only the meeting host or an Admin can delete this meeting.");
    }

    await ref.delete();
    return ok({ deleted: true, id: meetingId });
  } catch (err) {
    return handleApiError(err);
  }
}
