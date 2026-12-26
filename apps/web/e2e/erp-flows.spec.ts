import { test, expect } from "@playwright/test";

const API_BASE = "http://localhost:4000/api/v1";

test.describe("EnterpriseX End-to-End ERP & AI Flows", () => {
  test("completes signup, login, executive dashboard, and AI Copilot with offline degradation", async ({
    page,
  }) => {
    const uniqueEmail = `e2e-admin-${Date.now()}@enterprisex.io`;
    const password = "EnterpriseX#2026";

    await page.goto("/");
    await expect(page.getByText("EnterpriseX Overview")).toBeVisible();

    // Unauthenticated users cannot access protected workspace routes
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);

    // Sign up via UI
    await page.goto("/signup");
    await page.getByPlaceholder("Jane Doe").fill("E2E Admin");
    await page.getByPlaceholder("name@company.com").fill(uniqueEmail);
    await page.getByPlaceholder("At least 8 characters").fill(password);
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page).toHaveURL(/\/login/);

    // Log in via UI
    await page.getByPlaceholder("name@company.com").fill(uniqueEmail);
    await page.getByPlaceholder("Enter your password").fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole("heading", { name: "Executive Overview" })).toBeVisible();
    await expect(page.getByText("Cash Position")).toBeVisible();

    // Open AI Copilot and send a query to live /api/v1/ai/assist
    await page.getByLabel("Toggle AI Copilot").click();
    await expect(page.getByTestId("ai-copilot-drawer")).toBeVisible();

    await page
      .getByPlaceholder("Ask Copilot about POs, stock, invoices...")
      .fill("Summarize pending PO approvals over $10k");
    await page.getByLabel("Send prompt").click();

    await expect(page.getByText(/PO-2026-0841/i).first()).toBeVisible({
      timeout: 10_000,
    });

    // Toggle AI offline and confirm core ERP dashboard remains usable
    await page.getByLabel("AI Provider Enabled").click();
    await expect(page.getByTestId("ai-offline-banner")).toBeVisible();
    await expect(page.getByText("Cash Position", { exact: true })).toBeVisible();
  });

  test("verifies P2P workflow, compensation rollback, O2C, and journal balance invariants", async ({
    request,
    page,
  }) => {
    const email = `e2e-ops-${Date.now()}@enterprisex.io`;
    const password = "EnterpriseX#2026";

    await request.post(`${API_BASE}/auth/signup`, {
      data: { fullName: "E2E Ops", email, password, role: "admin" },
    });
    const loginRes = await request.post(`${API_BASE}/auth/login`, {
      data: { email, password },
    });
    expect(loginRes.ok()).toBeTruthy();
    const { accessToken, user } = (await loginRes.json()).data as {
      accessToken: string;
      user: { id: string; fullName: string; email: string; role: string };
    };
    const authHeaders = { Authorization: `Bearer ${accessToken}` };

    // 1. Happy-path P2P workflow
    const wfCreate = await request.post(`${API_BASE}/workflows/p2p`, {
      headers: authHeaders,
      data: {
        idempotencyKey: `e2e-p2p-${Date.now()}`,
        poNumber: `PO-E2E-${Date.now().toString().slice(-4)}`,
        vendorName: "Apex Precision Components",
        warehouse: "WH-NYC-01",
        sku: "SKU-1042",
        qty: 5,
        unitPrice: 145,
      },
    });
    expect(wfCreate.status()).toBe(201);
    const wfId = (await wfCreate.json()).data.id as string;

    const wfAdvance = await request.post(`${API_BASE}/workflows/p2p/${wfId}/advance`, {
      headers: authHeaders,
      data: {},
    });
    expect(wfAdvance.status()).toBe(200);
    expect((await wfAdvance.json()).data.state).toBe("COMPLETED");

    // 2. Compensation rollback on downstream journal failure
    const wfFailCreate = await request.post(`${API_BASE}/workflows/p2p`, {
      headers: authHeaders,
      data: {
        idempotencyKey: `e2e-p2p-fail-${Date.now()}`,
        poNumber: `PO-FAIL-${Date.now().toString().slice(-4)}`,
        vendorName: "Nordic Cloud Infrastructure",
        warehouse: "WH-NYC-01",
        sku: "SKU-9010",
        qty: 1,
        unitPrice: 1200,
      },
    });
    const wfFailId = (await wfFailCreate.json()).data.id as string;
    const wfComp = await request.post(`${API_BASE}/workflows/p2p/${wfFailId}/advance`, {
      headers: authHeaders,
      data: { simulateJournalFailure: true },
    });
    expect(wfComp.status()).toBe(200);
    expect((await wfComp.json()).data.state).toBe("COMPENSATED");

    // 3. Reject unbalanced journal entry
    const badJe = await request.post(`${API_BASE}/finance/journal-entries`, {
      headers: authHeaders,
      data: {
        memo: "Unbalanced E2E check",
        sourceModule: "Manual GL",
        status: "Posted",
        lines: [
          { accountCode: "1100", accountName: "Cash", debit: 500, credit: 0 },
          { accountCode: "4000", accountName: "Revenue", debit: 0, credit: 300 },
        ],
      },
    });
    expect(badJe.status()).toBe(400);
    expect(["VALIDATION_ERROR", "UNBALANCED_JOURNAL_ENTRY"]).toContain(
      (await badJe.json()).error.code
    );

    // 4. Reject payment exceeding remaining invoice balance (or 404 on unseeded DB)
    const invListRes = await request.get(`${API_BASE}/invoicing/invoices`, {
      headers: authHeaders,
    });
    const invList = ((await invListRes.json()).data ?? []) as Array<{
      id: string;
      invoiceNumber: string;
    }>;
    const targetInvoiceId = invList[0]?.id ?? "INV-2026-5082";
    const overpay = await request.post(`${API_BASE}/invoicing/payments`, {
      headers: authHeaders,
      data: {
        invoiceId: targetInvoiceId,
        amount: 999999,
        method: "ACH Wire",
      },
    });
    if (invList.length > 0) {
      expect(overpay.status()).toBe(400);
      expect((await overpay.json()).error.code).toBe("PAYMENT_EXCEEDS_BALANCE");
    } else {
      expect(overpay.status()).toBe(404);
      expect((await overpay.json()).error.code).toBe("INVOICE_NOT_FOUND");
    }

    // 5. Verify UI navigation renders Finance & Procurement pages cleanly when authenticated
    await page.goto("/");
    await page.evaluate(
      ({ token, usr }) => {
        window.localStorage.setItem("enterprisex_access_token", token);
        window.localStorage.setItem("enterprisex_user", JSON.stringify(usr));
      },
      { token: accessToken, usr: user }
    );
    await page.goto("/finance/journal-entries");
    await expect(page.getByText(/Journal Entries/i).first()).toBeVisible();
  });
});
