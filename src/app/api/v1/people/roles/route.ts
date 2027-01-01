import { NextRequest } from "next/server";
import { z } from "zod";
import { AppError, handleApiError, ok, okList } from "@/lib/api/response";
import { requireSession } from "@/server/auth/session";
import { orgCollection } from "@/server/firebase-admin/admin";
import { assertPermission } from "@/server/permissions/rbac";
import { recordAuditEvent } from "@/server/services/audit";
import {
  CURRENT_SCHEMA_VERSION,
  ROLES,
  type CustomRoleDoc,
} from "@/types/domain";

const createRoleSchema = z.object({
  label: z.string().trim().min(2, "Role name must be at least 2 characters.").max(60),
  description: z.string().trim().max(240).optional(),
  permissions: z.object({
    brandsManage: z.boolean().default(false),
    contentManage: z.boolean().default(true),
    financeRead: z.boolean().default(false),
    financeWrite: z.boolean().default(false),
    teamManage: z.boolean().default(false),
    allBrands: z.boolean().default(true),
  }),
});

function toRoleKey(label: string): string {
  return label
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
}

export async function GET() {
  try {
    const ctx = await requireSession();
    const snap = await orgCollection("customRoles", ctx.orgId)
      .orderBy("label", "asc")
      .get();
    const roles = snap.docs.map((d) => d.data() as CustomRoleDoc);
    return okList(roles);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireSession();
    assertPermission(ctx.member, "users", "create");

    const input = createRoleSchema.parse(await req.json());
    const key = toRoleKey(input.label);
    if (!key) {
      throw new AppError(422, "VALIDATION_ERROR", "Please use letters or numbers for the role name.");
    }

    if ((ROLES as readonly string[]).includes(key)) {
      throw new AppError(409, "CONFLICT", "A built-in role with that name already exists.");
    }

    const existingSnap = await orgCollection("customRoles", ctx.orgId)
      .where("key", "==", key)
      .limit(1)
      .get();
    if (!existingSnap.empty) {
      throw new AppError(409, "CONFLICT", "A custom role with that name already exists.");
    }

    const nowIso = new Date().toISOString();
    const ref = orgCollection("customRoles", ctx.orgId).doc();
    const roleDoc: CustomRoleDoc = {
      id: ref.id,
      organizationId: ctx.orgId,
      key,
      label: input.label,
      ...(input.description ? { description: input.description } : {}),
      permissions: input.permissions,
      createdByUid: ctx.uid,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await ref.set(roleDoc);

    try {
      await recordAuditEvent({
        actorUserId: ctx.uid,
        entityType: "customRole",
        entityId: ref.id,
        action: "CUSTOM_ROLE_CREATED",
        after: { key, label: input.label, permissions: input.permissions },
        orgId: ctx.orgId,
      });
    } catch (err) {
      console.warn("Non-fatal audit log error on custom role creation:", err);
    }

    return ok(roleDoc, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
