import { NextRequest } from "next/server";
import { z } from "zod";
import { AppError, handleApiError, ok, okList } from "@/lib/api/response";
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import {
  canAccessChannel,
  isDmChannel,
  type TeamMessageDoc,
} from "@/features/connect/services/connect";
import { createNotifications } from "@/features/notifications/services/notification-writer";

const createMessageSchema = z.object({
  channelId: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1, "Message cannot be empty.").max(2000),
});

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const channelId = req.nextUrl.searchParams.get("channelId") || "general";

    if (!canAccessChannel(ctx.uid, channelId)) {
      throw new AppError(403, "FORBIDDEN", "You do not have access to this conversation.");
    }

    const snap = await orgCollection("messages", ctx.orgId)
      .where("channelId", "==", channelId)
      .get();

    const messages = snap.docs
      .map((d) => d.data() as TeamMessageDoc)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .slice(-100);

    return okList(messages);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const input = createMessageSchema.parse(await req.json());

    if (!canAccessChannel(ctx.uid, input.channelId)) {
      throw new AppError(403, "FORBIDDEN", "You do not have access to post in this conversation.");
    }

    const ref = orgCollection("messages", ctx.orgId).doc();
    const message: TeamMessageDoc = {
      id: ref.id,
      organizationId: ctx.orgId,
      channelId: input.channelId,
      channelType: isDmChannel(input.channelId) ? "DM" : "CHANNEL",
      senderId: ctx.uid,
      senderName: ctx.member.displayName,
      senderRole: ctx.member.role,
      body: input.body,
      createdAt: new Date().toISOString(),
    };

    await ref.set(message);

    // Send in-app alert to DM recipient automatically
    if (message.channelType === "DM") {
      const participants = input.channelId.slice(3).split("__");
      const recipientId = participants.find((id) => id !== ctx.uid);
      if (recipientId) {
        await createNotifications(
          [
            {
              userId: recipientId,
              type: "SYSTEM",
              title: `New message from ${ctx.member.displayName}`,
              message: input.body.slice(0, 140),
              linkHref: `/people/connect?dm=${encodeURIComponent(ctx.uid)}`,
              dedupeKey: `dm_${message.id}_${recipientId}`,
            },
          ],
          ctx.orgId,
        ).catch(() => {});
      }
    }

    return ok(message, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
