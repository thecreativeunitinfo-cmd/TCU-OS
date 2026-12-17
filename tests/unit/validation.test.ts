import { describe, expect, it } from "vitest";
import {
  approvalDecisionSchema,
  createApprovalFeedbackSchema,
  createBrandPackageSchema,
  createBrandSchema,
  createDeliverablePlanSchema,
  createInvitationSchema,
  createInvoiceSchema,
  createShootSchema,
  createTaskSchema,
  signupRequestSchema,
  updateShootSchema,
  updateTaskSchema,
} from "@/lib/validation/schemas";

describe("Zod validation schemas", () => {
  it("validates brandCode uppercase format", () => {
    expect(
      createBrandSchema.safeParse({
        brandCode: "BR01",
        name: "Brand 01",
        monthlyFeePaise: 2500000,
      }).success,
    ).toBe(true);

    expect(
      createBrandSchema.safeParse({
        brandCode: "br-01",
        name: "Brand 01",
      }).success,
    ).toBe(false);
  });

  it("requires blockerReason when a task is marked BLOCKED", () => {
    expect(
      createTaskSchema.safeParse({
        title: "Edit launch reel",
        taskType: "EDIT",
        status: "BLOCKED",
      }).success,
    ).toBe(false);

    expect(
      createTaskSchema.safeParse({
        title: "Edit launch reel",
        taskType: "EDIT",
        status: "BLOCKED",
        blockerReason: "Waiting on brand logo vector",
      }).success,
    ).toBe(true);
  });

  it("enforces shoot endsAt > startsAt", () => {
    expect(
      createShootSchema.safeParse({
        brandId: "BR01",
        title: "Studio Shoot",
        shootType: "PRODUCT",
        startsAt: "2026-12-20T09:00:00.000Z",
        endsAt: "2026-12-20T08:00:00.000Z",
        location: "Mumbai Studio",
      }).success,
    ).toBe(false);
  });

  it("requires feedback for REVISION_REQUIRED or REJECTED approvals", () => {
    expect(
      approvalDecisionSchema.safeParse({
        decision: "REVISION_REQUIRED",
        feedback: "",
      }).success,
    ).toBe(false);

    expect(
      approvalDecisionSchema.safeParse({
        decision: "APPROVED",
      }).success,
    ).toBe(true);
  });

  it("rejects floating-point invoice amounts", () => {
    expect(
      createInvoiceSchema.safeParse({
        brandId: "BR01",
        invoiceNumber: "TCU-2026-001",
        billingPeriodStart: "2026-12-01",
        billingPeriodEnd: "2026-12-31",
        lineItems: [{ description: "Retainer", quantity: 1, unitAmountPaise: 100.5 }],
      }).success,
    ).toBe(false);
  });

  it("enforces minimum 8-character password and valid email on signup", () => {
    expect(
      signupRequestSchema.safeParse({
        email: "member@thecreativeunit.in",
        password: "short",
      }).success,
    ).toBe(false);

    expect(
      signupRequestSchema.safeParse({
        email: "Member@TheCreativeUnit.in",
        password: "strong-password-123",
        displayName: "Team Member",
      }).success,
    ).toBe(true);
  });

  it("enforces periodEnd >= periodStart on deliverable plans and brand packages", () => {
    expect(
      createDeliverablePlanSchema.safeParse({
        brandId: "BR01",
        periodStart: "2026-12-31",
        periodEnd: "2026-12-01",
      }).success,
    ).toBe(false);

    expect(
      createBrandPackageSchema.safeParse({
        packageName: "Growth",
        effectiveFrom: "2026-12-01",
        effectiveTo: "2026-11-30",
        feePaise: 4500000,
      }).success,
    ).toBe(false);
  });

  it("accepts FREELANCER invitations and FREELANCE brand engagements", () => {
    expect(
      createInvitationSchema.safeParse({
        email: "editor@freelance.in",
        displayName: "Freelance Editor",
        role: "FREELANCER",
        employmentType: "FREELANCE",
        specialty: "Reels Editor",
        assignedBrandIds: ["BR01"],
      }).success,
    ).toBe(true);

    expect(
      createBrandSchema.safeParse({
        brandCode: "BR20",
        name: "One-Off Shoot Brand",
        engagementType: "FREELANCE",
      }).success,
    ).toBe(true);
  });

  it("validates Phase 3 update and feedback schemas", () => {
    expect(updateShootSchema.safeParse({}).success).toBe(false);
    expect(
      updateShootSchema.safeParse({
        status: "RESCHEDULED",
        rawFootage: { driveUrl: "https://drive.google.com/drive/folders/123" },
      }).success,
    ).toBe(true);

    expect(updateTaskSchema.safeParse({}).success).toBe(false);
    expect(
      updateTaskSchema.safeParse({
        status: "BLOCKED",
        blockerReason: "Waiting on brand kit",
      }).success,
    ).toBe(true);

    expect(createApprovalFeedbackSchema.safeParse({ body: "" }).success).toBe(false);
    expect(
      createApprovalFeedbackSchema.safeParse({ body: "Trim intro hook by 1.5s" }).success,
    ).toBe(true);
  });
});
