import { AppError } from "@/lib/api/response";
import type { MemberDoc, Role } from "@/types/domain";

export type Resource =
  | "users"
  | "settings"
  | "brands"
  | "content"
  | "shoots"
  | "tasks"
  | "approvals"
  | "publishing"
  | "deliverablePlans"
  | "communications"
  | "invoices"
  | "expenses"
  | "reports"
  | "auditEvents";

export type Action = "create" | "read" | "update" | "approve" | "delete";

export type Scope = "all" | "assigned" | "none";

type RoleMatrix = Record<Role, Record<Resource, Partial<Record<Action, Scope>>>>;

const FULL_CRUD: Partial<Record<Action, Scope>> = {
  create: "all",
  read: "all",
  update: "all",
  approve: "all",
  delete: "all",
};

const READ_ALL: Partial<Record<Action, Scope>> = { read: "all" };
const READ_ASSIGNED: Partial<Record<Action, Scope>> = { read: "assigned" };
const CRUD_ASSIGNED: Partial<Record<Action, Scope>> = {
  create: "assigned",
  read: "assigned",
  update: "assigned",
  delete: "assigned",
};

/**
 * Explicit RBAC permission matrix aligned with docs/.../AUTH_RBAC.md §3.
 * Deny-by-default: any missing action or "none" scope is rejected.
 */
export const PERMISSION_MATRIX: RoleMatrix = {
  SUPERADMIN: {
    users: FULL_CRUD,
    settings: FULL_CRUD,
    brands: FULL_CRUD,
    content: FULL_CRUD,
    shoots: FULL_CRUD,
    tasks: FULL_CRUD,
    approvals: FULL_CRUD,
    publishing: FULL_CRUD,
    deliverablePlans: FULL_CRUD,
    communications: FULL_CRUD,
    invoices: FULL_CRUD,
    expenses: FULL_CRUD,
    reports: READ_ALL,
    auditEvents: READ_ALL,
  },
  FOUNDER_DIRECTOR: {
    users: FULL_CRUD,
    settings: FULL_CRUD,
    brands: FULL_CRUD,
    content: FULL_CRUD,
    shoots: FULL_CRUD,
    tasks: FULL_CRUD,
    approvals: FULL_CRUD,
    publishing: FULL_CRUD,
    deliverablePlans: FULL_CRUD,
    communications: FULL_CRUD,
    invoices: FULL_CRUD,
    expenses: FULL_CRUD,
    reports: READ_ALL,
    auditEvents: READ_ALL,
  },
  HR_MANAGER_PR: {
    users: FULL_CRUD,
    settings: FULL_CRUD,
    brands: FULL_CRUD,
    content: FULL_CRUD,
    shoots: FULL_CRUD,
    tasks: FULL_CRUD,
    approvals: FULL_CRUD,
    publishing: FULL_CRUD,
    deliverablePlans: FULL_CRUD,
    communications: FULL_CRUD,
    invoices: FULL_CRUD,
    expenses: FULL_CRUD,
    reports: READ_ALL,
    auditEvents: READ_ALL,
  },
  EXECUTIVE_MANAGER: {
    users: READ_ALL,
    settings: READ_ALL,
    brands: FULL_CRUD,
    content: FULL_CRUD,
    shoots: FULL_CRUD,
    tasks: FULL_CRUD,
    approvals: FULL_CRUD,
    publishing: FULL_CRUD,
    deliverablePlans: FULL_CRUD,
    communications: FULL_CRUD,
    invoices: READ_ALL,
    expenses: READ_ALL,
    reports: READ_ALL,
    auditEvents: READ_ALL,
  },
  EVENT_FULLSTACK_DEV: {
    users: {},
    settings: READ_ALL,
    brands: READ_ALL,
    content: { create: "all", read: "all", update: "all" },
    shoots: FULL_CRUD,
    tasks: { create: "all", read: "all", update: "all" },
    approvals: { create: "all", read: "all", update: "all" },
    publishing: { create: "all", read: "all", update: "all" },
    deliverablePlans: READ_ALL,
    communications: { create: "all", read: "all", update: "all" },
    invoices: {},
    expenses: {},
    reports: READ_ALL,
    auditEvents: {},
  },
  UI_UX_GRAPHIC_DESIGNER: {
    users: {},
    settings: READ_ALL,
    brands: READ_ALL,
    content: { create: "all", read: "all", update: "all" },
    shoots: READ_ALL,
    tasks: { read: "all", update: "all" },
    approvals: { create: "all", read: "all", update: "all" },
    publishing: READ_ALL,
    deliverablePlans: READ_ALL,
    communications: READ_ALL,
    invoices: {},
    expenses: {},
    reports: READ_ALL,
    auditEvents: {},
  },
  OWNER: {
    users: FULL_CRUD,
    settings: FULL_CRUD,
    brands: FULL_CRUD,
    content: FULL_CRUD,
    shoots: FULL_CRUD,
    tasks: FULL_CRUD,
    approvals: FULL_CRUD,
    publishing: FULL_CRUD,
    deliverablePlans: FULL_CRUD,
    communications: FULL_CRUD,
    invoices: FULL_CRUD,
    expenses: FULL_CRUD,
    reports: READ_ALL,
    auditEvents: READ_ALL,
  },
  ADMIN: {
    users: FULL_CRUD,
    settings: FULL_CRUD,
    brands: FULL_CRUD,
    content: FULL_CRUD,
    shoots: FULL_CRUD,
    tasks: FULL_CRUD,
    approvals: FULL_CRUD,
    publishing: FULL_CRUD,
    deliverablePlans: FULL_CRUD,
    communications: FULL_CRUD,
    invoices: FULL_CRUD,
    expenses: FULL_CRUD,
    reports: READ_ALL,
    auditEvents: READ_ALL,
  },
  OPS_MANAGER: {
    users: READ_ALL,
    settings: READ_ALL,
    brands: FULL_CRUD,
    content: FULL_CRUD,
    shoots: FULL_CRUD,
    tasks: FULL_CRUD,
    approvals: FULL_CRUD,
    publishing: FULL_CRUD,
    deliverablePlans: FULL_CRUD,
    communications: FULL_CRUD,
    invoices: READ_ALL,
    expenses: READ_ALL,
    reports: READ_ALL,
    auditEvents: READ_ALL,
  },
  ACCOUNT_MANAGER: {
    users: {},
    settings: READ_ALL,
    brands: { read: "assigned", update: "assigned" },
    content: CRUD_ASSIGNED,
    shoots: CRUD_ASSIGNED,
    tasks: CRUD_ASSIGNED,
    approvals: { read: "assigned", create: "assigned", approve: "assigned" },
    publishing: READ_ASSIGNED,
    deliverablePlans: CRUD_ASSIGNED,
    communications: CRUD_ASSIGNED,
    invoices: READ_ASSIGNED,
    expenses: {},
    reports: READ_ASSIGNED,
    auditEvents: {},
  },
  CONTENT_STRATEGIST: {
    users: {},
    settings: READ_ALL,
    brands: READ_ASSIGNED,
    content: CRUD_ASSIGNED,
    shoots: READ_ASSIGNED,
    tasks: CRUD_ASSIGNED,
    approvals: { read: "assigned", create: "assigned", update: "assigned" },
    publishing: READ_ASSIGNED,
    deliverablePlans: READ_ASSIGNED,
    communications: READ_ASSIGNED,
    invoices: {},
    expenses: {},
    reports: READ_ASSIGNED,
    auditEvents: {},
  },
  PRODUCTION: {
    users: {},
    settings: READ_ALL,
    brands: READ_ASSIGNED,
    content: { read: "assigned", update: "assigned" },
    shoots: { read: "assigned", update: "assigned" },
    tasks: { read: "assigned", update: "assigned" },
    approvals: READ_ASSIGNED,
    publishing: READ_ASSIGNED,
    deliverablePlans: READ_ASSIGNED,
    communications: {},
    invoices: {},
    expenses: {},
    reports: READ_ASSIGNED,
    auditEvents: {},
  },
  EDITOR: {
    users: {},
    settings: READ_ALL,
    brands: READ_ASSIGNED,
    content: { read: "assigned", update: "assigned" },
    shoots: READ_ASSIGNED,
    tasks: { read: "assigned", update: "assigned" },
    approvals: { read: "assigned", create: "assigned" },
    publishing: READ_ASSIGNED,
    deliverablePlans: READ_ASSIGNED,
    communications: {},
    invoices: {},
    expenses: {},
    reports: READ_ASSIGNED,
    auditEvents: {},
  },
  PUBLISHER: {
    users: {},
    settings: READ_ALL,
    brands: READ_ASSIGNED,
    content: READ_ASSIGNED,
    shoots: READ_ASSIGNED,
    tasks: { read: "assigned", update: "assigned" },
    approvals: READ_ASSIGNED,
    publishing: CRUD_ASSIGNED,
    deliverablePlans: READ_ASSIGNED,
    communications: {},
    invoices: READ_ASSIGNED,
    expenses: {},
    reports: READ_ASSIGNED,
    auditEvents: {},
  },
  FINANCE: {
    users: {},
    settings: READ_ALL,
    brands: READ_ALL,
    content: READ_ALL,
    shoots: {},
    tasks: READ_ALL,
    approvals: {},
    publishing: READ_ALL,
    deliverablePlans: READ_ALL,
    communications: {},
    invoices: FULL_CRUD,
    expenses: FULL_CRUD,
    reports: READ_ALL,
    auditEvents: {},
  },
  FREELANCER: {
    users: {},
    settings: READ_ALL,
    brands: READ_ASSIGNED,
    content: READ_ASSIGNED,
    shoots: { read: "assigned", update: "assigned" },
    tasks: { read: "assigned", update: "assigned" },
    approvals: { read: "assigned", create: "assigned" },
    publishing: {},
    deliverablePlans: {},
    communications: {},
    invoices: {},
    expenses: {},
    reports: READ_ASSIGNED,
    auditEvents: {},
  },
  VIEWER: {
    users: {},
    settings: READ_ALL,
    brands: READ_ASSIGNED,
    content: READ_ASSIGNED,
    shoots: READ_ASSIGNED,
    tasks: READ_ASSIGNED,
    approvals: READ_ASSIGNED,
    publishing: READ_ASSIGNED,
    deliverablePlans: READ_ASSIGNED,
    communications: READ_ASSIGNED,
    invoices: {},
    expenses: {},
    reports: READ_ASSIGNED,
    auditEvents: {},
  },
};

export function getPermissionScope(
  member: Pick<MemberDoc, "role" | "permissions" | "isActive">,
  resource: Resource,
  action: Action,
): Scope {
  if (!member.isActive) {
    return "none";
  }

  // Explicit override strings in the form "resource:action:all" or "resource:action:assigned"
  const overrideAll = `${resource}:${action}:all`;
  const overrideAssigned = `${resource}:${action}:assigned`;
  const overrideDeny = `${resource}:${action}:none`;

  if (member.permissions.includes(overrideDeny)) {
    return "none";
  }
  if (member.permissions.includes(overrideAll)) {
    return "all";
  }
  if (member.permissions.includes(overrideAssigned)) {
    return "assigned";
  }

  return PERMISSION_MATRIX[member.role]?.[resource]?.[action] ?? "none";
}

export function canAccessRecord(
  member: Pick<MemberDoc, "role" | "permissions" | "assignedBrandIds" | "isActive">,
  resource: Resource,
  action: Action,
  brandId?: string,
): boolean {
  const scope = getPermissionScope(member, resource, action);
  if (scope === "none") return false;
  if (scope === "all") return true;
  if (!brandId) return false;
  return member.assignedBrandIds.includes(brandId);
}

export function assertPermission(
  member: Pick<MemberDoc, "role" | "permissions" | "assignedBrandIds" | "isActive">,
  resource: Resource,
  action: Action,
  brandId?: string,
): Scope {
  const scope = getPermissionScope(member, resource, action);
  if (scope === "none") {
    throw new AppError(403, "FORBIDDEN", `Missing permission for ${resource}:${action}.`);
  }
  if (scope === "assigned" && brandId && !member.assignedBrandIds.includes(brandId)) {
    throw new AppError(403, "FORBIDDEN", `You are not assigned to brand ${brandId}.`);
  }
  return scope;
}

export function getEffectivePermissionSummary(
  member: Pick<MemberDoc, "role" | "permissions" | "isActive">,
): Record<Resource, Partial<Record<Action, Scope>>> {
  const resources = Object.keys(PERMISSION_MATRIX.OWNER) as Resource[];
  const actions: Action[] = ["create", "read", "update", "approve", "delete"];
  const summary = {} as Record<Resource, Partial<Record<Action, Scope>>>;

  for (const resource of resources) {
    const entry: Partial<Record<Action, Scope>> = {};
    for (const action of actions) {
      const scope = getPermissionScope(member, resource, action);
      if (scope !== "none") {
        entry[action] = scope;
      }
    }
    summary[resource] = entry;
  }

  return summary;
}
