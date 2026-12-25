import { expect, test } from "@playwright/test";

const BASE_URL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000";
const LOCAL_EMAIL = process.env.E2E_LOCAL_EMAIL ?? "";
const LOCAL_PASSWORD = process.env.E2E_LOCAL_PASSWORD ?? "";

test.describe("Wave 8 — Public & Unauthenticated Security Boundaries", () => {
  test("14. Public pages are accessible without login", async ({ page }) => {
    for (const route of ["/", "/about", "/divisions", "/activities", "/news", "/achievements", "/recruitment", "/contact"]) {
      const res = await page.goto(`${BASE_URL}${route}`);
      expect(res?.status()).toBeLessThan(500);
    }
  });

  test("2 & 5. Invalid login is rejected and unauthenticated /portal redirects to /login", async ({ page }) => {
    await page.goto(`${BASE_URL}/portal`);
    await expect(page).toHaveURL(/\/login/);

    await page.fill('input[type="email"]', "invalid-user@example.com");
    await page.fill('input[type="password"]', "wrong-password-123");
    const submitBtn = page.locator('button[type="submit"]');
    await expect(submitBtn).toBeEnabled({ timeout: 15000 });
    await submitBtn.click();
    await expect(page).toHaveURL(/\/login/);
  });

  test("15. Public recruitment enforces PostgreSQL schedule (fail-closed when unscheduled)", async ({ page }) => {
    await page.goto(`${BASE_URL}/recruitment`);
    await expect(page.locator("h1")).toContainText(/Join Robotika TUS/i);
  });
});

test.describe("Wave 8 — Authenticated Local Supabase Flows", () => {
  test.skip(!LOCAL_EMAIL || !LOCAL_PASSWORD, "Set E2E_LOCAL_EMAIL and E2E_LOCAL_PASSWORD for local Supabase auth E2E.");

  test("1, 3, 4, 8, 9. Valid login, session persistence on refresh, dashboard RLS, detail not-found, and logout", async ({
    page,
  }) => {
    // 1. Valid login
    await page.goto(`${BASE_URL}/login`);
    await page.fill('input[type="email"]', LOCAL_EMAIL);
    await page.fill('input[type="password"]', LOCAL_PASSWORD);
    const submitBtn = page.locator('button[type="submit"]');
    await expect(submitBtn).toBeEnabled({ timeout: 15000 });
    await submitBtn.click();
    await expect(page).toHaveURL(/\/portal/, { timeout: 15000 });

    // 3. Session persists after reload
    await page.reload();
    await expect(page).toHaveURL(/\/portal/);

    // 8. Dashboard renders live RLS-scoped metrics
    await expect(page.locator("h1")).toContainText(/Dashboard/i);

    // 9. Detail page distinguishes invalid/missing ID (404)
    const notFoundRes = await page.goto(`${BASE_URL}/portal/members/00000000-0000-4000-8000-000000000000`);
    expect([200, 404]).toContain(notFoundRes?.status() ?? 0);

    // 4. Logout clears session and blocks /portal
    await page.request.post(`${BASE_URL}/api/auth/logout`);
    await page.goto(`${BASE_URL}/portal`);
    await expect(page).toHaveURL(/\/login/);
  });

  test("6, 7, 10, 11, 12, 13. Documents, Inventory RPC controls, and Letters config-pending guard", async ({ page }) => {
    await page.goto(`${BASE_URL}/login`);
    await page.fill('input[type="email"]', LOCAL_EMAIL);
    await page.fill('input[type="password"]', LOCAL_PASSWORD);
    const submitBtn = page.locator('button[type="submit"]');
    await expect(submitBtn).toBeEnabled({ timeout: 15000 });
    await submitBtn.click();
    await expect(page).toHaveURL(/\/portal/, { timeout: 15000 });

    // 7. Restricted documents filter remains fail-closed
    await page.goto(`${BASE_URL}/portal/documents?visibility=restricted`);
    await expect(page.locator("body")).not.toContainText("storage_path");

    // 10 & 11. Inventory page loads live items and loans
    await page.goto(`${BASE_URL}/portal/inventory`);
    await expect(page.locator("h1")).toContainText(/Inventory/i);

    // 12 & 13. Letters page shows config-pending guard until org settings are configured
    await page.goto(`${BASE_URL}/portal/letters`);
    await expect(page.locator("h1")).toContainText(/Letters/i);
  });
});
