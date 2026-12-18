import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api/response";
import { markAllNotificationsReadSchema } from "@/lib/validation/schemas";
import { requireSession } from "@/server/auth/session";
import { getAdminDb, orgCollection } from "@/server/firebase-admin/admin";
import type { NotificationDoc } from "@/types/domain";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const sp = req.nextUrl.searchParams;
    const unreadOnly = sp.get("unreadOnly") === "true";
    const limitParam = Number(sp.get("limit") ?? "40");
    const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 100) : 40;

    const snap = await orgCollection("notifications", ctx.orgId)
      .where("userId", "==", ctx.uid)
      .get();

    const all = snap.docs
      .map((d) => d.data() as NotificationDoc)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const unreadCount = all.filter((item) => !item.readAt).length;
    const filtered = unreadOnly ? all.filter((item) => !item.readAt) : all;

    return ok({
      items: filtered.slice(0, limit),
      unreadCount,
      totalCount: all.length,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const ctx = await requireSession();
    const raw = await req.text();
    if (raw.trim()) {
      markAllNotificationsReadSchema.parse(JSON.parse(raw));
    }

    const snap = await orgCollection("notifications", ctx.orgId)
      .where("userId", "==", ctx.uid)
      .get();

    const unreadDocs = snap.docs.filter((doc) => {
      const data = doc.data() as NotificationDoc;
      return !data.readAt;
    });

    const nowIso = new Date().toISOString();
    const db = getAdminDb();

    for (let i = 0; i < unreadDocs.length; i += 400) {
      const batch = db.batch();
      for (const doc of unreadDocs.slice(i, i + 400)) {
        batch.update(doc.ref, { readAt: nowIso });
      }
      await batch.commit();
    }

    return ok({
      markedReadCount: unreadDocs.length,
      readAt: nowIso,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
