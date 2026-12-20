import nextDynamic from "next/dynamic";
import { WorkspaceListSkeleton } from "@/components/ui/PageSkeletons";
import { isAuthTemporarilyDisabled } from "@/server/auth/auth-flag";
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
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
  const initialDmUid = typeof sp.dm === "string" ? sp.dm : undefined;

  let members: MemberDoc[] = [ctx.member];

  try {
    const memberSnap = await orgCollection("members", ctx.orgId)
      .orderBy("displayName", "asc")
      .get();
    if (!memberSnap.empty) {
      members = memberSnap.docs.map((d) => d.data() as MemberDoc);
    }
  } catch (err) {
    if (!isAuthTemporarilyDisabled()) {
      throw err;
    }
  }

  return (
    <ConnectWorkspaceClient
      orgId={ctx.orgId}
      currentUid={ctx.uid}
      members={members}
      initialDmUid={initialDmUid}
    />
  );
}
