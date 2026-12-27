import { expect, test } from "@playwright/test";

const BASE_URL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000";
const ROLE_PASSWORD = process.env.E2E_ROLE_PASSWORD ?? "";

async function loginAs(page: import("@playwright/test").Page, email: string, password: string) {
  await page.goto(`${BASE_URL}/login`);
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', password);
  const submitBtn = page.locator('button[type="submit"]');
  await expect(submitBtn).toBeEnabled({ timeout: 15000 });
  await submitBtn.click();
}

async function logout(page: import("@playwright/test").Page) {
  await page.request.post(`${BASE_URL}/api/auth/logout`, {
    headers: { origin: BASE_URL },
  });
}

test.describe("Phase 2 — Full RBAC Hierarchy Acceptance (Local Supabase Only)", () => {
  test.skip(!ROLE_PASSWORD, "Set E2E_ROLE_PASSWORD after running setup_local_e2e_roles.sql on Local Supabase.");

  test("1. Chairperson & Vice Chairperson can read restricted documents and access finance", async ({ page }) => {
    for (const email of ["chair@local.test", "vicechair@local.test"]) {
      await loginAs(page, email, ROLE_PASSWORD);
      await expect(page).toHaveURL(/\/portal/, { timeout: 15000 });

      await page.goto(`${BASE_URL}/portal/documents`);
      await expect(page.locator("body")).toContainText("LOCAL-E2E-MEMBERS-DOC");
      await expect(page.locator("body")).toContainText("LOCAL-E2E-RESTRICTED-DOC");

      await page.goto(`${BASE_URL}/portal/finance`);
      await expect(page.locator("h1")).toContainText(/Finance/i);
      await logout(page);
    }
  });

  test("2. Secretary I & II cannot read restricted documents and are denied finance", async ({ page }) => {
    for (const email of ["secretary1@local.test", "secretary2@local.test"]) {
      await loginAs(page, email, ROLE_PASSWORD);
      await expect(page).toHaveURL(/\/portal/, { timeout: 15000 });

      await page.goto(`${BASE_URL}/portal/documents`);
      await expect(page.locator("body")).toContainText("LOCAL-E2E-MEMBERS-DOC");
      await expect(page.locator("body")).not.toContainText("LOCAL-E2E-RESTRICTED-DOC");

      await page.goto(`${BASE_URL}/portal/finance`);
      await expect(page.locator("body")).toContainText(/Access Restricted/i);
      await logout(page);
    }
  });

  test("3. Treasurer I & II can access finance but cannot read restricted documents", async ({ page }) => {
    for (const email of ["treasurer1@local.test", "treasurer2@local.test"]) {
      await loginAs(page, email, ROLE_PASSWORD);
      await expect(page).toHaveURL(/\/portal/, { timeout: 15000 });

      await page.goto(`${BASE_URL}/portal/finance`);
      await expect(page.locator("h1")).toContainText(/Finance/i);

      await page.goto(`${BASE_URL}/portal/documents`);
      await expect(page.locator("body")).toContainText("LOCAL-E2E-MEMBERS-DOC");
      await expect(page.locator("body")).not.toContainText("LOCAL-E2E-RESTRICTED-DOC");
      await logout(page);
    }
  });

  test("4. Division Managers (Cominfo, Software, Mechanical, Electrical) & Anggota are denied restricted docs and finance", async ({ page }) => {
    const accounts = [
      "cominfo@local.test",
      "software@local.test",
      "mechanical@local.test",
      "electrical@local.test",
      "anggota@local.test",
    ];
    for (const email of accounts) {
      await loginAs(page, email, ROLE_PASSWORD);
      await expect(page).toHaveURL(/\/portal/, { timeout: 15000 });

      await page.goto(`${BASE_URL}/portal/documents`);
      await expect(page.locator("body")).toContainText("LOCAL-E2E-MEMBERS-DOC");
      await expect(page.locator("body")).not.toContainText("LOCAL-E2E-RESTRICTED-DOC");

      await page.goto(`${BASE_URL}/portal/finance`);
      await expect(page.locator("body")).toContainText(/Access Restricted/i);
      await logout(page);
    }
  });

  test("5. Super Admin (non-member, active profile) accesses finance & settings, but is denied restricted docs", async ({ page }) => {
    await loginAs(page, "admin@local.test", ROLE_PASSWORD);
    await expect(page).toHaveURL(/\/portal/, { timeout: 15000 });

    await page.goto(`${BASE_URL}/portal/documents`);
    await expect(page.locator("body")).toContainText("LOCAL-E2E-MEMBERS-DOC");
    await expect(page.locator("body")).not.toContainText("LOCAL-E2E-RESTRICTED-DOC");

    await page.goto(`${BASE_URL}/portal/finance`);
    await expect(page.locator("h1")).toContainText(/Finance/i);

    await page.goto(`${BASE_URL}/portal/settings`);
    await expect(page.locator("h1")).toContainText(/Settings/i);
    await logout(page);
  });

  test("6. Applicant, Inactive, and No-Permission accounts enforce strict boundaries", async ({ page }) => {
    await loginAs(page, "applicant@local.test", ROLE_PASSWORD);
    await expect(page).toHaveURL(/\/portal/, { timeout: 15000 });
    await page.goto(`${BASE_URL}/portal/documents`);
    await expect(page.locator("body")).toContainText(/Access Restricted/i);
    await logout(page);

    await loginAs(page, "inactive@local.test", ROLE_PASSWORD);
    await page.goto(`${BASE_URL}/portal`);
    await expect(page).toHaveURL(/\/login/);

    await loginAs(page, "noperm@local.test", ROLE_PASSWORD);
    await page.goto(`${BASE_URL}/portal`);
    await expect(page).toHaveURL(/\/login/);
  });
});
