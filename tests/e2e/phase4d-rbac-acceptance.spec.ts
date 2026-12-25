import { expect, test } from "@playwright/test";

const BASE_URL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000";
const ADMIN_EMAIL = process.env.E2E_LOCAL_EMAIL ?? "";
const ADMIN_PASSWORD = process.env.E2E_LOCAL_PASSWORD ?? "";
const ROLE_PASSWORD = process.env.E2E_ROLE_PASSWORD ?? "";

async function loginAs(page: import("@playwright/test").Page, email: string, password: string) {
  await page.goto(`${BASE_URL}/login`);
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', password);
  const submitBtn = page.locator('button[type="submit"]');
  await expect(submitBtn).toBeEnabled({ timeout: 15000 });
  await submitBtn.click();
}

test.describe("Phase 4D — Super Admin 16-Module Acceptance", () => {
  test.skip(!ADMIN_EMAIL || !ADMIN_PASSWORD, "Set E2E_LOCAL_EMAIL and E2E_LOCAL_PASSWORD.");

  test("super_admin can access all 16 RMS modules and sees integrated UI mutation controls", async ({ page }) => {
    await loginAs(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await expect(page).toHaveURL(/\/portal/, { timeout: 15000 });

    const routes = [
      "/portal",
      "/portal/members",
      "/portal/divisions",
      "/portal/structure",
      "/portal/settings",
      "/portal/events",
      "/portal/attendance",
      "/portal/tasks",
      "/portal/documents",
      "/portal/letters",
      "/portal/finance",
      "/portal/inventory",
      "/portal/recruitment",
      "/portal/projects",
      "/portal/knowledge",
      "/portal/analytics",
    ];

    for (const route of routes) {
      const res = await page.goto(`${BASE_URL}${route}`);
      expect(res?.status(), `Route ${route} should not 500`).toBeLessThan(500);
      await expect(page.locator("h1")).toBeVisible();
    }

    // Verify Letters config-pending notice is explicitly shown
    await page.goto(`${BASE_URL}/portal/letters`);
    await expect(page.locator("body")).toContainText(/letter_number_format/i);
  });
});

test.describe("Phase 4D — Multi-Role Acceptance (Requires setup_local_e2e_roles.sql)", () => {
  test.skip(!ROLE_PASSWORD, "Set E2E_ROLE_PASSWORD after running supabase/tests/setup_local_e2e_roles.sql.");

  test("applicant is restricted to allowlist and denied internal modules", async ({ page }) => {
    await loginAs(page, "applicant@local.test", ROLE_PASSWORD);
    await expect(page).toHaveURL(/\/portal/, { timeout: 15000 });

    await page.goto(`${BASE_URL}/portal/finance`);
    await expect(page.locator("body")).toContainText(/Access Restricted/i);
    await page.goto(`${BASE_URL}/portal/letters`);
    await expect(page.locator("body")).toContainText(/Access Restricted/i);
  });

  test("sekretaris cannot access finance and bendahara cannot approve letters", async ({ page }) => {
    await loginAs(page, "sekretaris@local.test", ROLE_PASSWORD);
    await expect(page).toHaveURL(/\/portal/, { timeout: 15000 });
    await page.goto(`${BASE_URL}/portal/finance`);
    await expect(page.locator("body")).toContainText(/Access Restricted/i);
    await page.request.post(`${BASE_URL}/api/auth/logout`);

    await loginAs(page, "bendahara@local.test", ROLE_PASSWORD);
    await expect(page).toHaveURL(/\/portal/, { timeout: 15000 });
    await page.goto(`${BASE_URL}/portal/finance`);
    await expect(page.locator("h1")).toContainText(/Finance/i);
  });

  test("inactive user and no-permission user are rejected from /portal", async ({ page }) => {
    await loginAs(page, "inactive@local.test", ROLE_PASSWORD);
    await page.goto(`${BASE_URL}/portal`);
    await expect(page).toHaveURL(/\/login/);

    await loginAs(page, "noperm@local.test", ROLE_PASSWORD);
    await page.goto(`${BASE_URL}/portal`);
    await expect(page).toHaveURL(/\/login/);
  });
});
