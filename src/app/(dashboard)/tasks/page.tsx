import nextDynamic from "next/dynamic";
import { KanbanBoardSkeleton } from "@/components/ui/PageSkeletons";
import { isAuthTemporarilyDisabled } from "@/server/auth/auth-flag";

const TasksWorkspaceClient = nextDynamic(
  () => import("@/features/tasks/components/TasksWorkspaceClient").then((m) => m.TasksWorkspaceClient),
  { loading: () => <KanbanBoardSkeleton columns={6} /> },
);
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import { assertPermission, canAccessRecord } from "@/server/permissions/rbac";
import { computeTeamWorkload, type MemberWorkloadRow } from "@/features/tasks/services/task-workload";
import type { BrandDoc, ContentItemDoc, MemberDoc, ProductionTaskDoc } from "@/types/domain";

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requireSession();
  const scope = assertPermission(ctx.member, "tasks", "read");
  const canCreate = canAccessRecord(ctx.member, "tasks", "create");
  const canUpdate = canAccessRecord(ctx.member, "tasks", "update");
  const sp = await searchParams;
  const openNewByDefault = sp.new === "1";

  let tasks: ProductionTaskDoc[] = [];
  let brands: BrandDoc[] = [];
  let members: MemberDoc[] = [ctx.member];
  let contents: ContentItemDoc[] = [];

  try {
    const [taskSnap, brandSnap, memberSnap, contentSnap] = await Promise.all([
      orgCollection("productionTasks", ctx.orgId).get(),
      orgCollection("brands", ctx.orgId).orderBy("name", "asc").get(),
      canAccessRecord(ctx.member, "users", "read")
        ? orgCollection("members", ctx.orgId).orderBy("displayName", "asc").get()
        : Promise.resolve(null),
      orgCollection("contentItems", ctx.orgId).get(),
    ]);

    tasks = taskSnap.docs
      .map((d) => d.data() as ProductionTaskDoc)
      .sort((a, b) => {
        const da = a.dueAt ?? "9999-12-31T00:00:00.000Z";
        const db = b.dueAt ?? "9999-12-31T00:00:00.000Z";
        return da.localeCompare(db) || b.createdAt.localeCompare(a.createdAt);
      });
    brands = brandSnap.docs.map((d) => d.data() as BrandDoc);
    contents = contentSnap.docs
      .map((d) => d.data() as ContentItemDoc)
      .filter((c) => !c.archivedAt && c.workflowStatus !== "CANCELLED");

    if (scope === "assigned") {
      const allowed = new Set(ctx.member.assignedBrandIds);
      tasks = tasks.filter(
        (t) => t.assigneeId === ctx.uid || (t.brandId ? allowed.has(t.brandId) : false),
      );
      brands = brands.filter((b) => allowed.has(b.id));
      contents = contents.filter((c) => allowed.has(c.brandId));
    }

    if (memberSnap && !memberSnap.empty) {
      members = memberSnap.docs.map((d) => d.data() as MemberDoc).filter((m) => m.isActive);
    }
  } catch (err) {
    if (!isAuthTemporarilyDisabled()) {
      throw err;
    }
  }

  const workload: MemberWorkloadRow[] = computeTeamWorkload({ members, tasks });

  return (
    <TasksWorkspaceClient
      currentUid={ctx.uid}
      initialTasks={tasks}
      brands={brands}
      members={members}
      contents={contents}
      workload={workload}
      canCreate={canCreate}
      canUpdate={canUpdate}
      openNewByDefault={openNewByDefault}
    />
  );
}
