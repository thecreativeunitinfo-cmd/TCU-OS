import { describe, expect, it } from "vitest";
import {
  resolveContentStatusAfterApproval,
  validateApprovalDecision,
} from "@/features/approvals/services/approval-rules";

describe("validateApprovalDecision", () => {
  it("allows APPROVED without mandatory feedback when status is PENDING", () => {
    expect(() =>
      validateApprovalDecision({
        currentStatus: "PENDING",
        decision: "APPROVED",
      }),
    ).not.toThrow();
  });

  it("rejects deciding an already decided approval", () => {
    expect(() =>
      validateApprovalDecision({
        currentStatus: "APPROVED",
        decision: "REVISION_REQUIRED",
        feedback: "Too late",
      }),
    ).toThrow(/already been decided/i);
  });

  it("requires non-empty feedback for REVISION_REQUIRED and REJECTED", () => {
    expect(() =>
      validateApprovalDecision({
        currentStatus: "PENDING",
        decision: "REVISION_REQUIRED",
        feedback: "   ",
      }),
    ).toThrow(/feedback is required/i);

    expect(() =>
      validateApprovalDecision({
        currentStatus: "PENDING",
        decision: "REJECTED",
      }),
    ).toThrow(/feedback is required/i);
  });
});

describe("resolveContentStatusAfterApproval", () => {
  it("moves IN_PRODUCTION -> IN_REVIEW on INTERNAL approval and IN_REVIEW -> APPROVED on CLIENT approval", () => {
    expect(
      resolveContentStatusAfterApproval({
        currentContentStatus: "IN_PRODUCTION",
        reviewType: "INTERNAL",
        decision: "APPROVED",
      }),
    ).toBe("IN_REVIEW");

    expect(
      resolveContentStatusAfterApproval({
        currentContentStatus: "IN_REVIEW",
        reviewType: "CLIENT",
        decision: "APPROVED",
      }),
    ).toBe("APPROVED");
  });

  it("returns active items to IN_PRODUCTION on REVISION_REQUIRED or REJECTED while preserving PUBLISHED", () => {
    expect(
      resolveContentStatusAfterApproval({
        currentContentStatus: "IN_REVIEW",
        reviewType: "CLIENT",
        decision: "REVISION_REQUIRED",
      }),
    ).toBe("IN_PRODUCTION");

    expect(
      resolveContentStatusAfterApproval({
        currentContentStatus: "PUBLISHED",
        reviewType: "INTERNAL",
        decision: "REJECTED",
      }),
    ).toBe("PUBLISHED");
  });
});
