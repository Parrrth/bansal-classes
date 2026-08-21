import { test as base, expect, Page } from '@playwright/test';

type AuthFixtures = {
  adminPage: Page;
};

export const test = base.extend<AuthFixtures>({
  adminPage: async ({ browser }, use) => {
    const email = process.env.E2E_ADMIN_EMAIL;
    const password = process.env.E2E_ADMIN_PASSWORD;

    if (!email || !password) {
      throw new Error(
        'Missing E2E credentials: Ensure E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD are set in your .env.local file.'
      );
    }

    const context = await browser.newContext();
    const page = await context.newPage();

    // 1. Navigate to login
    await page.goto('/login');

    // 2. SWITCH TO ADMIN TAB
    await page.getByText('Admin', { exact: true }).click();
    await page.waitForTimeout(500);

    // 3. Fill credentials
    await page.locator('input[type="email"]').fill(email);
    await page.locator('input[type="password"]').fill(password);

    // 4. Submit form
    await page.locator('button[type="submit"]').click();

    // 5. Check for explicit error messages on the screen
    const errorLocator = page.getByText(/invalid/i);
    if (await errorLocator.isVisible({ timeout: 2500 }).catch(() => false)) {
      throw new Error(`Login failed on UI for user: ${email}. Please check test account credentials.`);
    }

    // 6. Wait for redirection to the ACTUAL admin path
    // Using a broader regex to catch /admin or /admin/superadmin
    await page.waitForURL(/\/admin/, { timeout: 15000 });

    await use(page);

    await context.close();
  },
});

export { expect };