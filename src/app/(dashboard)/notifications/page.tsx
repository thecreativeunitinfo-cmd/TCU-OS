import nextDynamic from "next/dynamic";
import { WorkspaceListSkeleton } from "@/components/ui/PageSkeletons";
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import type { JobRunDoc, NotificationDoc } from "@/types/domain";

const NotificationsClient = nextDynamic(
  () =>
    import("@/components/features/notifications/NotificationsClient").then(
      (m) => m.NotificationsClient,
    ),
  { loading: () => <WorkspaceListSkeleton kpis={4} /> },
);

export default async function NotificationsPage() {
  const ctx = await requireSession();
  const canRunDigest =
    ctx.member.role === "OWNER" ||
    ctx.member.role === "ADMIN" ||
    ctx.member.role === "OPS_MANAGER";

  let items: NotificationDoc[] = [];
  let unreadCount = 0;
  let jobRuns: JobRunDoc[] = [];

  try {
    const [notifSnap, runsSnap] = await Promise.all([
      orgCollection("notifications", ctx.orgId)
        .where("userId", "==", ctx.uid)
        .get(),
      canRunDigest
        ? orgCollection("jobRuns", ctx.orgId).get()
        : Promise.resolve(null),
    ]);

    const all = notifSnap.docs
      .map((d) => d.data() as NotificationDoc)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    unreadCount = all.filter((i) => !i.readAt).length;
    items = all.slice(0, 60);

    if (runsSnap) {
      jobRuns = runsSnap.docs
        .map((d) => d.data() as JobRunDoc)
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
        .slice(0, 15);
    }
  } catch {
    items = [];
    unreadCount = 0;
    jobRuns = [];
  }

  return (
    <NotificationsClient
      initialItems={items}
      initialUnreadCount={unreadCount}
      initialJobRuns={jobRuns}
      canRunDigest={canRunDigest}
    />
  );
}
