import type { MemberDoc, ProductionTaskDoc } from "@/types/domain";

export interface MemberWorkloadRow {
  uid: string;
  displayName: string;
  role: string;
  openTasks: number;
  blockedTasks: number;
  overdueTasks: number;
  dueNext7Days: number;
  completedTasks: number;
  estimatedMinutesOpen: number;
}

export function computeTeamWorkload(params: {
  members: MemberDoc[];
  tasks: ProductionTaskDoc[];
  now?: Date;
}): MemberWorkloadRow[] {
  const nowMs = (params.now ?? new Date()).getTime();
  const next7DaysMs = nowMs + 7 * 86_400_000;

  const byUid = new Map<string, MemberWorkloadRow>();
  for (const m of params.members) {
    if (!m.isActive) continue;
    byUid.set(m.uid, {
      uid: m.uid,
      displayName: m.displayName,
      role: m.role,
      openTasks: 0,
      blockedTasks: 0,
      overdueTasks: 0,
      dueNext7Days: 0,
      completedTasks: 0,
      estimatedMinutesOpen: 0,
    });
  }

  for (const task of params.tasks) {
    if (!task.assigneeId) continue;
    let row = byUid.get(task.assigneeId);
    if (!row) {
      row = {
        uid: task.assigneeId,
        displayName: task.assigneeName ?? task.assigneeId,
        role: "MEMBER",
        openTasks: 0,
        blockedTasks: 0,
        overdueTasks: 0,
        dueNext7Days: 0,
        completedTasks: 0,
        estimatedMinutesOpen: 0,
      };
      byUid.set(task.assigneeId, row);
    }

    if (task.status === "COMPLETED") {
      row.completedTasks += 1;
      continue;
    }

    row.openTasks += 1;
    if (task.status === "BLOCKED") {
      row.blockedTasks += 1;
    }
    if (task.estimatedMinutes && task.estimatedMinutes > 0) {
      row.estimatedMinutesOpen += task.estimatedMinutes;
    }
    if (task.dueAt) {
      const dueMs = Date.parse(task.dueAt);
      if (!Number.isNaN(dueMs)) {
        if (dueMs < nowMs) {
          row.overdueTasks += 1;
        } else if (dueMs <= next7DaysMs) {
          row.dueNext7Days += 1;
        }
      }
    }
  }

  return Array.from(byUid.values()).sort(
    (a, b) => b.overdueTasks - a.overdueTasks || b.openTasks - a.openTasks,
  );
}
