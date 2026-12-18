import { describe, expect, it } from "vitest";
import { buildDailyDigestPlan } from "@/features/notifications/services/daily-digest";
import {
  CURRENT_SCHEMA_VERSION,
  DEFAULT_ORG_ID,
  type CommunicationDoc,
  type InvoiceDoc,
  type MemberDoc,
  type ProductionTaskDoc,
  type ShootDoc,
} from "@/types/domain";

const NOW = new Date("2026-12-18T05:30:00.000Z"); // 11:00 AM IST on 2026-12-18

function makeMember(uid: string, role: MemberDoc["role"], isActive = true): MemberDoc {
  return {
    uid,
    organizationId: DEFAULT_ORG_ID,
    displayName: uid,
    email: `${uid}@thecreativeunit.in`,
    role,
    assignedBrandIds: ["b1"],
    permissions: [],
    isActive,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  };
}

describe("buildDailyDigestPlan", () => {
  it("computes overdue tasks, due follow-ups, 24h shoots, overdue invoices, and deterministic dedupeKeys without BRxx prefixes", () => {
    const members: MemberDoc[] = [
      makeMember("owner-1", "OWNER"),
      makeMember("ops-1", "OPS_MANAGER"),
      makeMember("fin-1", "FINANCE"),
      makeMember("ed-1", "EDITOR"),
      makeMember("am-1", "ACCOUNT_MANAGER"),
      makeMember("inactive-ed", "EDITOR", false),
    ];

    const tasks: ProductionTaskDoc[] = [
      {
        id: "t1",
        organizationId: DEFAULT_ORG_ID,
        brandId: "b1",
        brandName: "ZebraLearn",
        title: "Cut launch reel",
        description: "Edit 30s launch hook",
        taskType: "VIDEO_EDIT",
        assigneeId: "ed-1",
        createdById: "ops-1",
        status: "IN_PROGRESS",
        priority: "HIGH",
        dueAt: "2026-12-17T12:00:00.000Z", // overdue
        schemaVersion: CURRENT_SCHEMA_VERSION,
        createdAt: "2026-12-15T10:00:00.000Z",
        updatedAt: "2026-12-15T10:00:00.000Z",
      },
      {
        id: "t2",
        organizationId: DEFAULT_ORG_ID,
        brandId: "b1",
        brandName: "ZebraLearn",
        title: "Already finished task",
        description: "Done",
        taskType: "DESIGN",
        assigneeId: "ed-1",
        createdById: "ops-1",
        status: "COMPLETED",
        priority: "LOW",
        dueAt: "2026-12-17T12:00:00.000Z",
        schemaVersion: CURRENT_SCHEMA_VERSION,
        createdAt: "2026-12-15T10:00:00.000Z",
        updatedAt: "2026-12-15T10:00:00.000Z",
      },
      {
        id: "t3",
        organizationId: DEFAULT_ORG_ID,
        title: "Deactivated assignee overdue",
        description: "Ignored for notification",
        taskType: "DESIGN",
        assigneeId: "inactive-ed",
        createdById: "ops-1",
        status: "NOT_STARTED",
        priority: "MEDIUM",
        dueAt: "2026-12-16T12:00:00.000Z",
        schemaVersion: CURRENT_SCHEMA_VERSION,
        createdAt: "2026-12-15T10:00:00.000Z",
        updatedAt: "2026-12-15T10:00:00.000Z",
      },
    ];

    const shoots: ShootDoc[] = [
      {
        id: "s1",
        organizationId: DEFAULT_ORG_ID,
        brandId: "b1",
        brandName: "ZebraLearn",
        title: "Studio Product Shoot",
        shootType: "PRODUCT",
        startsAt: "2026-12-18T10:00:00.000Z", // within 24h of NOW
        endsAt: "2026-12-18T14:00:00.000Z",
        timezone: "Asia/Kolkata",
        location: "TCU Studio",
        status: "SCHEDULED",
        shotList: ["Hero bottle"],
        props: [],
        crew: [{ uid: "ed-1", name: "Editor", responsibility: "DOP" }],
        contentIds: [],
        createdById: "ops-1",
        schemaVersion: CURRENT_SCHEMA_VERSION,
        createdAt: "2026-12-10T10:00:00.000Z",
        updatedAt: "2026-12-10T10:00:00.000Z",
      },
    ];

    const communications: CommunicationDoc[] = [
      {
        id: "comm1",
        organizationId: DEFAULT_ORG_ID,
        brandId: "b1",
        brandName: "ZebraLearn",
        occurredAt: "2026-12-16T10:00:00.000Z",
        channel: "WHATSAPP",
        summary: "Confirm January retainer brief",
        pendingFrom: "CLIENT",
        followUpAt: "2026-12-18T12:00:00.000Z", // today in IST
        status: "FOLLOW_UP",
        createdById: "am-1",
        schemaVersion: CURRENT_SCHEMA_VERSION,
        createdAt: "2026-12-16T10:00:00.000Z",
        updatedAt: "2026-12-16T10:00:00.000Z",
      },
    ];

    const invoices: InvoiceDoc[] = [
      {
        id: "inv1",
        organizationId: DEFAULT_ORG_ID,
        brandId: "b1",
        brandName: "ZebraLearn",
        invoiceNumber: "TCU-2026-001",
        billingPeriodStart: "2026-11-01",
        billingPeriodEnd: "2026-11-30",
        issuedAt: "2026-12-01T10:00:00.000Z",
        dueAt: "2026-12-15T18:29:59.000Z", // past due
        currency: "INR",
        lineItems: [
          {
            description: "Monthly Retainer",
            quantity: 1,
            unitAmountPaise: 5000000,
            lineTotalPaise: 5000000,
          },
        ],
        subtotalPaise: 5000000,
        taxPaise: 0,
        totalPaise: 5000000,
        paidPaise: 0,
        outstandingPaise: 5000000,
        status: "ISSUED",
        createdById: "fin-1",
        schemaVersion: CURRENT_SCHEMA_VERSION,
        createdAt: "2026-12-01T10:00:00.000Z",
        updatedAt: "2026-12-01T10:00:00.000Z",
      },
    ];

    const plan = buildDailyDigestPlan({
      dateKey: "2026-12-18",
      now: NOW,
      members,
      tasks,
      shoots,
      communications,
      invoices,
      brandManagers: { b1: "am-1" },
    });

    expect(plan.dateKey).toBe("2026-12-18");
    expect(plan.overdueTasksCount).toBe(2); // t1 + t3
    expect(plan.dueFollowupsCount).toBe(1);
    expect(plan.upcomingShootsCount).toBe(1);
    expect(plan.overdueInvoicesDetected).toBe(1);
    expect(plan.invoiceIdsToMarkOverdue).toEqual(["inv1"]);

    // Verify specific alerts routed accurately
    const editorOverdue = plan.notifications.find(
      (n) => n.userId === "ed-1" && n.dedupeKey === "2026-12-18_OVERDUE_TASKS_ed-1",
    );
    expect(editorOverdue).toBeDefined();
    expect(editorOverdue?.message).toContain("ZebraLearn: Cut launch reel");
    expect(editorOverdue?.message).not.toMatch(/\bBR\d{2}\b/);

    // Deactivated member receives zero notifications
    expect(plan.notifications.some((n) => n.userId === "inactive-ed")).toBe(false);

    // Finance and owner receive overdue invoice notice
    const finOverdue = plan.notifications.find(
      (n) => n.userId === "fin-1" && n.type === "INVOICE_OVERDUE",
    );
    expect(finOverdue?.linkHref).toBe("/finance/invoices/inv1");

    // Shoot crew & account manager receive upcoming shoot notice
    expect(
      plan.notifications.some((n) => n.userId === "ed-1" && n.type === "SHOOT_ASSIGNED"),
    ).toBe(true);
    expect(
      plan.notifications.some((n) => n.userId === "am-1" && n.type === "FOLLOWUP_DUE"),
    ).toBe(true);

    // Ops leads receive daily summary digest
    expect(
      plan.notifications.some(
        (n) => n.userId === "ops-1" && n.dedupeKey === "2026-12-18_OPS_SUMMARY_ops-1",
      ),
    ).toBe(true);
  });

  it("produces no notifications or invoice transitions when workspace is clean", () => {
    const plan = buildDailyDigestPlan({
      dateKey: "2026-12-18",
      now: NOW,
      members: [makeMember("owner-1", "OWNER")],
      tasks: [],
      shoots: [],
      communications: [],
      invoices: [],
    });

    expect(plan.overdueTasksCount).toBe(0);
    expect(plan.dueFollowupsCount).toBe(0);
    expect(plan.upcomingShootsCount).toBe(0);
    expect(plan.overdueInvoicesDetected).toBe(0);
    expect(plan.invoiceIdsToMarkOverdue).toEqual([]);
    expect(plan.notifications).toEqual([]);
  });
});
