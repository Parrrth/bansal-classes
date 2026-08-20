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

    // Navigate to login
    await page.goto('/login');

    // Fill credentials
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);

    // Submit form
    await page.locator('button[type="submit"]').click();

    // Check for explicit error messages on the screen
    const errorLocator = page.getByText(/invalid/i);
    if (await errorLocator.isVisible({ timeout: 2500 }).catch(() => false)) {
      throw new Error(`Login failed on UI for user: ${email}. Please check test account credentials.`);
    }

    // Wait for redirection to the admin dashboard
    await page.waitForURL(/\/dashboard\/admin/, { timeout: 15000 });

    await use(page);

    await context.close();
  },
});

export { expect };