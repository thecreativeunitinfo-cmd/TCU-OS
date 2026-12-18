import { describe, expect, it } from "vitest";
import { detectCrewConflicts } from "@/features/shoots/services/shoot-conflicts";
import type { ShootDoc } from "@/types/domain";

function makeShoot(overrides: Partial<ShootDoc>): ShootDoc {
  return {
    id: "shoot-1",
    organizationId: "tcu",
    brandId: "BR01",
    brandName: "Brand 01",
    title: "Product Shoot",
    shootType: "PRODUCT",
    startsAt: "2026-12-20T09:00:00.000Z",
    endsAt: "2026-12-20T13:00:00.000Z",
    timezone: "Asia/Kolkata",
    location: "Studio A",
    status: "SCHEDULED",
    shotList: [],
    props: [],
    crew: [{ uid: "u-dop", name: "Rohan DOP", responsibility: "Camera" }],
    contentIds: [],
    createdById: "owner",
    schemaVersion: 1,
    createdAt: "2026-12-10T00:00:00.000Z",
    updatedAt: "2026-12-10T00:00:00.000Z",
    ...overrides,
  };
}

describe("detectCrewConflicts", () => {
  it("detects overlapping shoot assignments for the same crew member", () => {
    const conflicts = detectCrewConflicts({
      startsAt: "2026-12-20T11:00:00.000Z",
      endsAt: "2026-12-20T15:00:00.000Z",
      crewUids: ["u-dop", "u-other"],
      existingShoots: [makeShoot({})],
    });

    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]).toMatchObject({
      crewUid: "u-dop",
      crewName: "Rohan DOP",
      conflictingShootId: "shoot-1",
    });
  });

  it("allows adjacent back-to-back shoots with half-open intervals", () => {
    const conflicts = detectCrewConflicts({
      startsAt: "2026-12-20T13:00:00.000Z",
      endsAt: "2026-12-20T16:00:00.000Z",
      crewUids: ["u-dop"],
      existingShoots: [makeShoot({})],
    });

    expect(conflicts).toHaveLength(0);
  });

  it("ignores CANCELLED shoots and excludes the shoot being updated", () => {
    const conflicts = detectCrewConflicts({
      shootId: "shoot-1",
      startsAt: "2026-12-20T10:00:00.000Z",
      endsAt: "2026-12-20T12:00:00.000Z",
      crewUids: ["u-dop"],
      existingShoots: [
        makeShoot({ id: "shoot-1" }),
        makeShoot({ id: "shoot-2", status: "CANCELLED" }),
      ],
    });

    expect(conflicts).toHaveLength(0);
  });
});
