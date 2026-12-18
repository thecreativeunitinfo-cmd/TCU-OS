import nextDynamic from "next/dynamic";
import { WorkspaceListSkeleton } from "@/components/ui/PageSkeletons";
import { isAuthEnabled } from "@/server/auth/auth-flag";
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import type { BrandDoc } from "@/types/domain";

const ProfileClient = nextDynamic(
  () => import("@/features/profile/components/ProfileClient").then((m) => m.ProfileClient),
  { loading: () => <WorkspaceListSkeleton kpis={2} /> },
);

export default async function ProfilePage() {
  const ctx = await requireSession();
  const assignedSet = new Set(ctx.member.assignedBrandIds ?? []);
  let assignedBrandNames: string[] = [];

  if (assignedSet.size > 0) {
    try {
      const snap = await orgCollection("brands", ctx.orgId).get();
      assignedBrandNames = snap.docs
        .map((d) => d.data() as BrandDoc)
        .filter((b) => assignedSet.has(b.id))
        .map((b) => b.name)
        .sort((a, b) => a.localeCompare(b));
    } catch {
      assignedBrandNames = Array.from(assignedSet);
    }
  }

  return (
    <ProfileClient
      initialMember={ctx.member}
      email={ctx.email}
      assignedBrandNames={assignedBrandNames}
      authEnabled={isAuthEnabled()}
    />
  );
}
