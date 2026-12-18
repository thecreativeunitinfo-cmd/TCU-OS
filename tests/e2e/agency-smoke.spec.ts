import { expect, test } from "@playwright/test";

const CORE_ROUTES = [
  { path: "/overview", heading: "Dashboard" },
  { path: "/account/notifications", heading: "Notifications & Digest" },
  { path: "/brands", heading: "Brands" },
  { path: "/content", heading: "Content Pipeline" },
  { path: "/production/shoots", heading: "Shoots" },
  { path: "/production/editing", heading: "Editing Queue" },
  { path: "/production/approvals", heading: "Approvals" },
  { path: "/production/publishing", heading: "Publishing" },
  { path: "/tasks", heading: "Tasks" },
  { path: "/finance", heading: "Finance" },
  { path: "/people/team", heading: "Team" },
  { path: "/brands/communications", heading: "Communications" },
  { path: "/finance/reports", heading: "Reports" },
  { path: "/account/settings", heading: "Settings" },
  { path: "/account/profile", heading: "My Profile" },
];

test.describe("TCU-OS Smoke & Navigation Verification", () => {
  test("dashboard renders KPI strips, action queue, brand-name-only list, and collapsible sidebar", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/overview");

    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
    await expect(page.getByText("Active Brands")).toBeVisible();
    await expect(page.getByText("Action Queue")).toBeVisible();
    await expect(page.getByText("Content Pipeline")).toBeVisible();

    // Ensure no legacy BRxx brand codes leak in rendered text
    const mainText = await page.locator("main").innerText();
    expect(mainText).not.toMatch(/\bBR\d{2}\b/);

    // Sidebar collapse -> expand toggle
    const collapseBtn = page.getByRole("button", { name: "Collapse sidebar" });
    await collapseBtn.click();
    await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
    await page.getByRole("button", { name: "Expand sidebar" }).click();
    await expect(page.getByRole("button", { name: "Collapse sidebar" })).toBeVisible();

    // Notification popover toggles cleanly
    await page.getByRole("button", { name: "Notifications" }).click();
    await expect(page.getByText(/Notifications \(\d+ unread\)/)).toBeVisible();
    await page.keyboard.press("Escape");

    // Global /dashboard redirect works
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/overview$/);

    expect(pageErrors).toEqual([]);
  });

  test("all primary workspace routes render cleanly without runtime errors", async ({ page }) => {
    test.setTimeout(120_000);
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    for (const route of CORE_ROUTES) {
      const response = await page.goto(route.path);
      expect(response?.status(), `Unexpected status for ${route.path}`).toBeLessThan(400);
      await expect(page.locator("h1").first()).toBeVisible();
    }

    expect(pageErrors).toEqual([]);
  });

  test("mobile navigation drawer opens and closes cleanly", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/overview");

    await page.getByRole("button", { name: "Open navigation" }).click();
    await expect(page.getByRole("button", { name: "Close navigation" })).toBeVisible();
    await page.getByRole("button", { name: "Close navigation" }).click();
    await expect(page.getByRole("button", { name: "Close navigation" })).toBeHidden();
  });

  test("health endpoint, validation guards, and invoice PDF endpoint behave properly", async ({
    request,
  }) => {
    const healthRes = await request.get("/api/v1/health");
    expect(healthRes.status()).toBe(200);
    const healthJson = (await healthRes.json()) as { data: { status: string; organizationId: string } };
    expect(healthJson.data.status).toBe("ok");
    expect(healthJson.data.organizationId).toBe("tcu");

    // Invalid brand payload rejected with 422
    const invalidBrandRes = await request.post("/api/v1/brands", {
      data: { name: "" },
    });
    expect(invalidBrandRes.status()).toBe(422);

    // Invalid payment payload rejected with 422
    const invalidPaymentRes = await request.post("/api/v1/finance/invoices/nonexistent/payments", {
      data: { amountPaise: 0 },
    });
    expect(invalidPaymentRes.status()).toBe(422);

    // Check PDF export on any existing invoice if present
    const invListRes = await request.get("/api/v1/finance/invoices");
    expect(invListRes.status()).toBe(200);
    const invJson = (await invListRes.json()) as { data: Array<{ id: string }> };
    const firstInvoice = invJson.data?.[0];
    if (firstInvoice) {
      const pdfRes = await request.get(`/api/v1/finance/invoices/${firstInvoice.id}/pdf`);
      expect(pdfRes.status()).toBe(200);
      expect(pdfRes.headers()["content-type"]).toContain("application/pdf");
      const bytes = await pdfRes.body();
      expect(bytes.subarray(0, 5).toString("utf8")).toBe("%PDF-");
    }
  });
});

/**
 * Full 18-Step End-to-End Lifecycle (opt-in via E2E_MUTATE=1 so default live runs never dirty production Firestore).
 */
test.describe("18-Step Agency Lifecycle (E2E_MUTATE=1)", () => {
  test.skip(process.env.E2E_MUTATE !== "1", "Set E2E_MUTATE=1 against staging/emulator to run mutating lifecycle");

  test("executes end-to-end brand -> deliverable -> shoot -> approval -> publish -> invoice -> payment flow", async ({
    request,
  }) => {
    const suffix = Date.now();
    const periodKey = "2026-12";

    // 1. Create Brand
    const brandRes = await request.post("/api/v1/brands", {
      data: {
        name: `E2E Smoke Brand ${suffix}`,
        monthlyFeePaise: 2500000,
        currency: "INR",
        status: "ACTIVE",
        engagementType: "RETAINER",
      },
    });
    expect(brandRes.status()).toBe(201);
    const brand = ((await brandRes.json()) as { data: { id: string } }).data;

    // 2. Deliverable Plan
    const planRes = await request.post("/api/v1/brands/deliverable-plans", {
      data: {
        brandId: brand.id,
        periodStart: `${periodKey}-01`,
        periodEnd: `${periodKey}-31`,
        status: "ACTIVE",
        targets: { REEL: { targetCount: 2, countingRule: "PER_PLATFORM_POST" } },
      },
    });
    expect(planRes.status()).toBe(201);

    // 3. Content Item
    const contentRes = await request.post("/api/v1/content", {
      data: {
        brandId: brand.id,
        title: `E2E Reel ${suffix}`,
        contentType: "REEL",
        platforms: ["INSTAGRAM"],
        brief: "30s product hook for E2E verification",
        priority: "HIGH",
        workflowStatus: "IN_PRODUCTION",
      },
    });
    expect(contentRes.status()).toBe(201);
    const content = ((await contentRes.json()) as { data: { id: string } }).data;

    // 4. Shoot
    const shootRes = await request.post("/api/v1/production/shoots", {
      data: {
        brandId: brand.id,
        title: `E2E Shoot ${suffix}`,
        shootType: "PRODUCT",
        startsAt: "2026-12-28T05:00:00.000Z",
        endsAt: "2026-12-28T08:00:00.000Z",
        timezone: "Asia/Kolkata",
        location: "TCU Studio",
        status: "SCHEDULED",
        shotList: ["Hero Shot"],
        props: [],
        crew: [],
        contentIds: [content.id],
      },
    });
    expect(shootRes.status()).toBe(201);

    // 5. Internal Approval + Approve
    const approvalRes = await request.post("/api/v1/production/approvals", {
      data: {
        brandId: brand.id,
        contentId: content.id,
        reviewType: "INTERNAL",
        draftUrl: "https://drive.google.com/example-draft",
      },
    });
    expect(approvalRes.status()).toBe(201);
    const approval = ((await approvalRes.json()) as { data: { id: string } }).data;

    const decisionRes = await request.post(`/api/v1/production/approvals/${approval.id}/decisions`, {
      data: { decision: "APPROVED", feedback: "Looks great" },
    });
    expect(decisionRes.status()).toBe(200);

    // 6. Schedule & Mark Published + Metrics
    const pubRes = await request.post("/api/v1/production/publications", {
      data: {
        brandId: brand.id,
        contentId: content.id,
        platform: "INSTAGRAM",
        status: "SCHEDULED",
        scheduledAt: "2026-12-29T12:00:00.000Z",
      },
    });
    expect(pubRes.status()).toBe(201);
    const pub = ((await pubRes.json()) as { data: { id: string } }).data;

    const markPubRes = await request.post(`/api/v1/production/publications/${pub.id}/mark-published`, {
      data: {
        publishedAt: "2026-12-29T12:05:00.000Z",
        postUrl: "https://instagram.com/reel/e2e",
      },
    });
    expect(markPubRes.status()).toBe(200);

    const metricsRes = await request.post(`/api/v1/production/publications/${pub.id}/metrics`, {
      data: {
        capturedAt: "2026-12-29T18:00:00.000Z",
        reach: 1200,
        views: 1850,
        likes: 95,
        source: "MANUAL",
      },
    });
    expect(metricsRes.status()).toBe(201);

    // 7. Create Invoice -> Issue -> Partial Payment -> PDF Export
    const invRes = await request.post("/api/v1/finance/invoices", {
      data: {
        brandId: brand.id,
        invoiceNumber: `TCU-E2E-${suffix}`,
        billingPeriodStart: `${periodKey}-01`,
        billingPeriodEnd: `${periodKey}-31`,
        currency: "INR",
        lineItems: [{ description: "Monthly Retainer", quantity: 1, unitAmountPaise: 2500000 }],
        taxPaise: 0,
      },
    });
    expect(invRes.status()).toBe(201);
    const inv = ((await invRes.json()) as { data: { id: string } }).data;

    const issueRes = await request.post(`/api/v1/finance/invoices/${inv.id}/issue`, {
      data: { dueAt: "2026-12-31T18:29:59.000Z" },
    });
    expect(issueRes.status()).toBe(200);

    const payRes = await request.post(`/api/v1/finance/invoices/${inv.id}/payments`, {
      data: {
        amountPaise: 1000000,
        currency: "INR",
        paidAt: "2026-12-18T10:00:00.000Z",
        method: "UPI",
        transactionReference: `UTR-E2E-${suffix}`,
        idempotencyKey: `e2e-pay-${suffix}`,
      },
    });
    expect(payRes.status()).toBe(201);
    const paidJson = (await payRes.json()) as {
      data: { invoice: { status: string; outstandingPaise: number } };
    };
    expect(paidJson.data.invoice.status).toBe("PARTIALLY_PAID");
    expect(paidJson.data.invoice.outstandingPaise).toBe(1500000);

    const pdfRes = await request.get(`/api/v1/finance/invoices/${inv.id}/pdf`);
    expect(pdfRes.status()).toBe(200);
    expect((await pdfRes.body()).subarray(0, 5).toString("utf8")).toBe("%PDF-");
  });
});
