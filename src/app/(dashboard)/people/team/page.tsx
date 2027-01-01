import nextDynamic from "next/dynamic";
import { WorkspaceListSkeleton } from "@/components/ui/PageSkeletons";
import { isAuthTemporarilyDisabled } from "@/server/auth/auth-flag";
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import { canAccessRecord } from "@/server/permissions/rbac";
import type {
  AccessRequestDoc,
  CustomRoleDoc,
  InvitationDoc,
  MemberDoc,
} from "@/types/domain";

const TeamDirectoryClient = nextDynamic(
  () => import("@/features/team/components/TeamDirectoryClient").then((m) => m.TeamDirectoryClient),
  { loading: () => <WorkspaceListSkeleton kpis={0} /> },
);

export default async function TeamPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requireSession();
  const canInvite = canAccessRecord(ctx.member, "users", "create");
  const canUpdate = canAccessRecord(ctx.member, "users", "update");
  const canReadAdminList = canAccessRecord(ctx.member, "users", "read");
  const sp = await searchParams;
  const openInviteByDefault = sp.invite === "1";
  const initialTab =
    sp.tab === "requests" && canInvite
      ? "requests"
      : sp.tab === "roles" && canInvite
        ? "roles"
        : sp.tab === "orgchart" || !canReadAdminList
          ? "orgchart"
          : "members";

  let members: MemberDoc[] = [ctx.member];
  let invitations: InvitationDoc[] = [];
  let accessRequests: AccessRequestDoc[] = [];
  let customRoles: CustomRoleDoc[] = [];

  try {
    const [memberSnap, inviteSnap, requestSnap, rolesSnap] = await Promise.all([
      orgCollection("members", ctx.orgId).orderBy("displayName", "asc").get(),
      canInvite
        ? orgCollection("invitations", ctx.orgId).orderBy("createdAt", "desc").get()
        : Promise.resolve(null),
      canInvite
        ? orgCollection("accessRequests", ctx.orgId).orderBy("createdAt", "desc").get()
        : Promise.resolve(null),
      canInvite
        ? orgCollection("customRoles", ctx.orgId).orderBy("label", "asc").get()
        : Promise.resolve(null),
    ]);
    if (!memberSnap.empty) {
      members = memberSnap.docs.map((d) => d.data() as MemberDoc);
    }
    if (inviteSnap && !inviteSnap.empty) {
      invitations = inviteSnap.docs.map((d) => d.data() as InvitationDoc);
    }
    if (requestSnap && !requestSnap.empty) {
      accessRequests = requestSnap.docs.map((d) => d.data() as AccessRequestDoc);
    }
    if (rolesSnap && !rolesSnap.empty) {
      customRoles = rolesSnap.docs.map((d) => d.data() as CustomRoleDoc);
    }
  } catch (err) {
    if (!isAuthTemporarilyDisabled()) {
      throw err;
    }
  }

  return (
    <TeamDirectoryClient
      initialMembers={members}
      initialInvitations={invitations}
      initialAccessRequests={accessRequests}
      initialCustomRoles={customRoles}
      canInvite={canInvite}
      canUpdate={canUpdate}
      currentUid={ctx.uid}
      initialTab={initialTab}
      openInviteByDefault={openInviteByDefault}
    />
  );
}
