import { readFileSync } from "fs";
import path from "path";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

let testEnv: RulesTestEnvironment;

describe("Firestore Security Rules", () => {
  beforeAll(async () => {
    const rules = readFileSync(path.resolve(process.cwd(), "firestore.rules"), "utf8");
    testEnv = await initializeTestEnvironment({
      projectId: "tcu-agency-os-rules-test",
      firestore: {
        rules,
        host: "127.0.0.1",
        port: 8080,
      },
    });
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await db.doc("organizations/tcu/members/owner-1").set({
        uid: "owner-1",
        role: "OWNER",
        assignedBrandIds: [],
        isActive: true,
      });
      await db.doc("organizations/tcu/members/am-1").set({
        uid: "am-1",
        role: "ACCOUNT_MANAGER",
        assignedBrandIds: ["BR01"],
        isActive: true,
      });
      await db.doc("organizations/tcu/members/inactive-1").set({
        uid: "inactive-1",
        role: "ADMIN",
        assignedBrandIds: [],
        isActive: false,
      });
      await db.doc("organizations/tcu/brands/BR01").set({
        brandCode: "BR01",
        name: "Brand 01",
        status: "ACTIVE",
      });
      await db.doc("organizations/tcu/brands/BR02").set({
        brandCode: "BR02",
        name: "Brand 02",
        status: "ACTIVE",
      });
      await db.doc("organizations/tcu/invoices/inv-1").set({
        brandId: "BR01",
        totalPaise: 2500000,
      });
      await db.doc("organizations/tcu/notifications/n-am-1").set({
        userId: "am-1",
        title: "Assigned task",
      });
      await db.doc("organizations/tcu/notifications/n-owner-1").set({
        userId: "owner-1",
        title: "Owner digest",
      });
      await db.doc("organizations/tcu/communications/comm-1").set({
        brandId: "BR01",
        summary: "Client call",
      });
      await db.doc("organizations/tcu/communications/comm-2").set({
        brandId: "BR02",
        summary: "Other brand call",
      });
      await db.doc("organizations/tcu/jobRuns/daily-digest_2026-12-18").set({
        status: "COMPLETED",
      });
    });
  });

  afterAll(async () => {
    await testEnv?.cleanup();
  });

  it("denies unauthenticated reads and writes", async () => {
    const unauthDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(unauthDb.doc("organizations/tcu/brands/BR01").get());
    await assertFails(unauthDb.doc("organizations/tcu/brands/BR01").set({ name: "Hacked" }));
  });

  it("denies deactivated members", async () => {
    const inactiveDb = testEnv.authenticatedContext("inactive-1").firestore();
    await assertFails(inactiveDb.doc("organizations/tcu/brands/BR01").get());
  });

  it("scopes Account Manager brand reads to assignedBrandIds and denies client writes", async () => {
    const amDb = testEnv.authenticatedContext("am-1").firestore();
    await assertSucceeds(amDb.doc("organizations/tcu/brands/BR01").get());
    await assertFails(amDb.doc("organizations/tcu/brands/BR02").get());
    await assertFails(amDb.doc("organizations/tcu/brands/BR01").update({ name: "Tampered" }));
  });

  it("blocks direct client access to finance and jobRuns collections", async () => {
    const ownerDb = testEnv.authenticatedContext("owner-1").firestore();
    const amDb = testEnv.authenticatedContext("am-1").firestore();
    await assertFails(ownerDb.doc("organizations/tcu/invoices/inv-1").get());
    await assertFails(amDb.doc("organizations/tcu/invoices/inv-1").get());
    await assertFails(ownerDb.doc("organizations/tcu/jobRuns/daily-digest_2026-12-18").get());
    await assertFails(ownerDb.doc("organizations/tcu/expenses/exp-1").get());
  });

  it("isolates notifications to recipient userId and denies client writes", async () => {
    const amDb = testEnv.authenticatedContext("am-1").firestore();
    const ownerDb = testEnv.authenticatedContext("owner-1").firestore();
    await assertSucceeds(amDb.doc("organizations/tcu/notifications/n-am-1").get());
    await assertFails(amDb.doc("organizations/tcu/notifications/n-owner-1").get());
    await assertFails(ownerDb.doc("organizations/tcu/notifications/n-am-1").get());
    await assertFails(amDb.doc("organizations/tcu/notifications/n-am-1").update({ readAt: "now" }));
  });

  it("scopes communications reads by assigned brandId and blocks writes", async () => {
    const amDb = testEnv.authenticatedContext("am-1").firestore();
    await assertSucceeds(amDb.doc("organizations/tcu/communications/comm-1").get());
    await assertFails(amDb.doc("organizations/tcu/communications/comm-2").get());
    await assertFails(amDb.doc("organizations/tcu/communications/comm-1").update({ status: "RESOLVED" }));
  });
});
