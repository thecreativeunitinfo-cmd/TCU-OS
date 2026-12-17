import { describe, expect, it } from "vitest";
import { assertPermission, canAccessRecord } from "@/server/permissions/rbac";
import type { MemberDoc } from "@/types/domain";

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
});
