import { describe, expect, it } from "vitest";
import { computeTeamWorkload } from "@/features/tasks/services/task-workload";
import type { MemberDoc, ProductionTaskDoc } from "@/types/domain";

function makeMember(uid: string, displayName: string, isActive = true): MemberDoc {
  return {
    uid,
    organizationId: "tcu",
    email: `${uid}@thecreativeunit.in`,
    displayName,
    role: "EDITOR",
    employmentType: "IN_HOUSE",
    assignedBrandIds: [],
    permissions: [],
    isActive,
    schemaVersion: 1,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  };
}

function makeTask(overrides: Partial<ProductionTaskDoc>): ProductionTaskDoc {
  return {
    id: "t-1",
    organizationId: "tcu",
    title: "Edit Reel",
    description: "",
    taskType: "EDITING",
    createdById: "owner",
    status: "IN_PROGRESS",
    priority: "MEDIUM",
    schemaVersion: 1,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("computeTeamWorkload", () => {
  it("computes open, blocked, overdue, due-next-7-days, completed, and estimatedMinutes", () => {
    const now = new Date("2026-12-15T12:00:00.000Z");
    const members = [
      makeMember("u1", "Aarav"),
      makeMember("u2", "Meera"),
      makeMember("u-inactive", "Former Staff", false),
    ];

    const tasks: ProductionTaskDoc[] = [
      makeTask({
        id: "t1",
        assigneeId: "u1",
        status: "IN_PROGRESS",
        dueAt: "2026-12-14T12:00:00.000Z", // overdue
        estimatedMinutes: 90,
      }),
      makeTask({
        id: "t2",
        assigneeId: "u1",
        status: "BLOCKED",
        blockerReason: "Missing audio",
        dueAt: "2026-12-18T12:00:00.000Z", // within 7d
        estimatedMinutes: 30,
      }),
      makeTask({
        id: "t3",
        assigneeId: "u1",
        status: "COMPLETED",
        estimatedMinutes: 120,
      }),
      makeTask({
        id: "t4",
        assigneeId: "u2",
        status: "NOT_STARTED",
        dueAt: "2026-12-28T12:00:00.000Z", // > 7d
        estimatedMinutes: 45,
      }),
      makeTask({
        id: "t5",
        status: "NOT_STARTED", // unassigned
        estimatedMinutes: 60,
      }),
    ];

    const rows = computeTeamWorkload({ members, tasks, now });
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      uid: "u1",
      openTasks: 2,
      blockedTasks: 1,
      overdueTasks: 1,
      dueNext7Days: 1,
      completedTasks: 1,
      estimatedMinutesOpen: 120,
    });
    expect(rows[1]).toMatchObject({
      uid: "u2",
      openTasks: 1,
      blockedTasks: 0,
      overdueTasks: 0,
      dueNext7Days: 0,
      completedTasks: 0,
      estimatedMinutesOpen: 45,
    });
  });
});
