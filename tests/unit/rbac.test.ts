import { describe, expect, it } from "vitest";
import { assertPermission, canAccessRecord } from "@/server/permissions/rbac";
import { formatRoleLabel, isAdminRole, type MemberDoc } from "@/types/domain";

function makeMember(overrides: Partial<MemberDoc> = {}): MemberDoc {
  return {
    uid: "user-1",
    organizationId: "tcu",
    displayName: "Test User",
    email: "test@thecreativeunit.in",
    role: "VIEWER",
    assignedBrandIds: ["BR01"],
    permissions: [],
    isActive: true,
    schemaVersion: 1,
    createdAt: "2026-12-17T00:00:00.000Z",
    updatedAt: "2026-12-17T00:00:00.000Z",
    ...overrides,
  };
}

describe("RBAC permission matrix", () => {
  it("denies all permissions when member is deactivated", () => {
    const inactiveAdmin = makeMember({ role: "ADMIN", isActive: false });
    expect(canAccessRecord(inactiveAdmin, "brands", "read", "BR01")).toBe(false);
    expect(() => assertPermission(inactiveAdmin, "users", "read")).toThrow();
  });

  it("enforces assigned brand isolation for Account Manager", () => {
    const am = makeMember({ role: "ACCOUNT_MANAGER", assignedBrandIds: ["BR01", "BR02"] });
    expect(canAccessRecord(am, "brands", "read", "BR01")).toBe(true);
    expect(canAccessRecord(am, "brands", "read", "BR03")).toBe(false);
    expect(canAccessRecord(am, "content", "create", "BR02")).toBe(true);
    expect(canAccessRecord(am, "expenses", "read", "BR01")).toBe(false);
  });

  it("isolates finance records from Production and Editor roles", () => {
    const prod = makeMember({ role: "PRODUCTION", assignedBrandIds: ["BR01"] });
    const editor = makeMember({ role: "EDITOR", assignedBrandIds: ["BR01"] });

    expect(canAccessRecord(prod, "invoices", "read", "BR01")).toBe(false);
    expect(canAccessRecord(prod, "expenses", "create")).toBe(false);
    expect(canAccessRecord(editor, "invoices", "create", "BR01")).toBe(false);
    expect(canAccessRecord(prod, "shoots", "update", "BR01")).toBe(true);
  });

  it("allows Finance full CRUD on invoices and expenses without user management access", () => {
    const finance = makeMember({ role: "FINANCE", assignedBrandIds: [] });
    expect(canAccessRecord(finance, "invoices", "create", "BR01")).toBe(true);
    expect(canAccessRecord(finance, "expenses", "create")).toBe(true);
    expect(canAccessRecord(finance, "users", "update")).toBe(false);
  });

  it("supports explicit permission overrides", () => {
    const ops = makeMember({
      role: "OPS_MANAGER",
      permissions: ["invoices:update:all", "brands:delete:none"],
    });
    expect(canAccessRecord(ops, "invoices", "update")).toBe(true);
    expect(canAccessRecord(ops, "brands", "delete", "BR01")).toBe(false);
  });

  it("scopes FREELANCER role strictly to assigned brands/tasks and blocks finance/admin", () => {
    const freelancer = makeMember({
      role: "FREELANCER",
      employmentType: "FREELANCE",
      specialty: "Video Editor",
      assignedBrandIds: ["BR01"],
    });
    expect(canAccessRecord(freelancer, "brands", "read", "BR01")).toBe(true);
    expect(canAccessRecord(freelancer, "brands", "read", "BR02")).toBe(false);
    expect(canAccessRecord(freelancer, "tasks", "update", "BR01")).toBe(true);
    expect(canAccessRecord(freelancer, "approvals", "create", "BR01")).toBe(true);
    expect(canAccessRecord(freelancer, "invoices", "read", "BR01")).toBe(false);
    expect(canAccessRecord(freelancer, "expenses", "read")).toBe(false);
    expect(canAccessRecord(freelancer, "users", "read")).toBe(false);
    expect(canAccessRecord(freelancer, "communications", "read", "BR01")).toBe(false);
  });

  it("enforces official 5 TCU agency roles accurately", () => {
    const founder = makeMember({ role: "FOUNDER_DIRECTOR", assignedBrandIds: [] });
    const hrPr = makeMember({ role: "HR_MANAGER_PR", assignedBrandIds: [] });
    const execMgr = makeMember({ role: "EXECUTIVE_MANAGER", assignedBrandIds: [] });
    const eventDev = makeMember({ role: "EVENT_FULLSTACK_DEV", assignedBrandIds: [] });
    const designer = makeMember({ role: "UI_UX_GRAPHIC_DESIGNER", assignedBrandIds: [] });

    // Admin roles: Founder & Director + HR Manager & PR
    expect(isAdminRole(founder.role)).toBe(true);
    expect(isAdminRole(hrPr.role)).toBe(true);
    expect(canAccessRecord(founder, "users", "update")).toBe(true);
    expect(canAccessRecord(hrPr, "users", "create")).toBe(true);
    expect(canAccessRecord(hrPr, "invoices", "create", "BR01")).toBe(true);
    expect(canAccessRecord(hrPr, "communications", "create", "BR01")).toBe(true);

    // Executive Manager: full ops + read-only team/finance
    expect(isAdminRole(execMgr.role)).toBe(false);
    expect(canAccessRecord(execMgr, "brands", "create")).toBe(true);
    expect(canAccessRecord(execMgr, "invoices", "read", "BR01")).toBe(true);
    expect(canAccessRecord(execMgr, "invoices", "create", "BR01")).toBe(false);
    expect(canAccessRecord(execMgr, "users", "read")).toBe(true);
    expect(canAccessRecord(execMgr, "users", "update")).toBe(false);

    // Event Management & Full Stack Developer: events/shoots/content/tasks without finance/admin
    expect(canAccessRecord(eventDev, "shoots", "create", "BR01")).toBe(true);
    expect(canAccessRecord(eventDev, "content", "update", "BR01")).toBe(true);
    expect(canAccessRecord(eventDev, "invoices", "read", "BR01")).toBe(false);
    expect(canAccessRecord(eventDev, "users", "read")).toBe(false);

    // UI/UX & Graphic Designer: design content/approvals/tasks without finance/admin
    expect(canAccessRecord(designer, "content", "create", "BR01")).toBe(true);
    expect(canAccessRecord(designer, "approvals", "create", "BR01")).toBe(true);
    expect(canAccessRecord(designer, "tasks", "update", "BR01")).toBe(true);
    expect(canAccessRecord(designer, "invoices", "read", "BR01")).toBe(false);
    expect(canAccessRecord(designer, "users", "read")).toBe(false);

    expect(formatRoleLabel("FOUNDER_DIRECTOR")).toBe("Founder & Director (Admin)");
    expect(formatRoleLabel("HR_MANAGER_PR")).toBe("HR Manager & PR (Admin)");
    expect(formatRoleLabel("UI_UX_GRAPHIC_DESIGNER")).toBe("UI/UX & Graphic Designer");
  });
});
