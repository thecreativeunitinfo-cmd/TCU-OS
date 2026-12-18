import nextDynamic from "next/dynamic";
import { WorkspaceListSkeleton } from "@/components/ui/PageSkeletons";
import { isAuthTemporarilyDisabled } from "@/server/auth/auth-flag";
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import type { MeetingDoc } from "@/features/connect/services/connect";
import type { MemberDoc } from "@/types/domain";

const ConnectWorkspaceClient = nextDynamic(
  () =>
    import("@/features/connect/components/ConnectWorkspaceClient").then(
      (m) => m.ConnectWorkspaceClient,
    ),
  { loading: () => <WorkspaceListSkeleton kpis={0} /> },
);

export default async function ConnectPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requireSession();
  const sp = await searchParams;

  const initialTab = sp.tab === "meetings" ? "meetings" : "messages";
  const initialDmUid = typeof sp.dm === "string" ? sp.dm : undefined;
  const initialCallUid = typeof sp.call === "string" ? sp.call : undefined;
  const initialRoomSlug = typeof sp.room === "string" ? sp.room : undefined;

  let members: MemberDoc[] = [ctx.member];
  let meetings: MeetingDoc[] = [];

  try {
    const [memberSnap, meetingSnap] = await Promise.all([
      orgCollection("members", ctx.orgId).orderBy("displayName", "asc").get(),
      orgCollection("meetings", ctx.orgId).get(),
    ]);
    if (!memberSnap.empty) {
      members = memberSnap.docs.map((d) => d.data() as MemberDoc);
    }
    if (!meetingSnap.empty) {
      meetings = meetingSnap.docs
        .map((d) => d.data() as MeetingDoc)
        .sort((a, b) => b.startsAt.localeCompare(a.startsAt))
        .slice(0, 50);
    }
  } catch (err) {
    if (!isAuthTemporarilyDisabled()) {
      throw err;
    }
  }

  return (
    <ConnectWorkspaceClient
      currentUid={ctx.uid}
      currentName={ctx.member.displayName}
      members={members}
      initialMeetings={meetings}
      initialTab={initialTab}
      initialDmUid={initialDmUid}
      initialCallUid={initialCallUid}
      initialRoomSlug={initialRoomSlug}
    />
  );
}
