import { test as base, expect, Page } from '@playwright/test';

type AuthFixtures = {
  adminPage: Page;
  studentPage: Page;
};

export const test = base.extend<AuthFixtures>({
  adminPage: async ({ browser }, use) => {
    const email = process.env.E2E_ADMIN_EMAIL;
    const password = process.env.E2E_ADMIN_PASSWORD;

    if (!email || !password) throw new Error('Missing E2E_ADMIN credentials.');

    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto('/login');
    await page.getByText('Admin', { exact: true }).click();
    await page.waitForTimeout(500);

    await page.locator('input[type="email"]').fill(email);
    await page.locator('input[type="password"]').fill(password);
    await page.locator('button[type="submit"]').click();

    if (await page.getByText(/invalid|could not verify/i).isVisible({ timeout: 2500 }).catch(() => false)) {
      throw new Error(`Admin login failed on UI for user: ${email}`);
    }

    try {
      await page.waitForURL(/\/admin/, { timeout: 15000 });
    } catch (error) {
      const currentUrl = page.url();
      throw new Error(`Admin login timeout. Current URL: ${currentUrl}. Expected URL matching /\\/admin/`);
    }
    
    await use(page);
    await context.close();
  },

  studentPage: async ({ browser }, use) => {
    const email = process.env.E2E_STUDENT_EMAIL;
    const password = process.env.E2E_STUDENT_PASSWORD;

    if (!email || !password) throw new Error('Missing E2E_STUDENT credentials.');

    const context = await browser.newContext();
    const page = await context.newPage();
    
    await page.goto('/login');
    await page.getByText('Student', { exact: true }).click();
    await page.waitForTimeout(500);

    await page.locator('input[type="email"]').fill(email);
    await page.locator('input[type="password"]').fill(password);
    await page.locator('button[type="submit"]').click();

    if (await page.getByText(/invalid|could not verify/i).isVisible({ timeout: 2500 }).catch(() => false)) {
      throw new Error(`Student login failed on UI for user: ${email}`);
    }

    try {
      await page.waitForURL(/\/dashboard\/student/, { timeout: 15000 });
    } catch (error) {
      const currentUrl = page.url();
      throw new Error(`Student login timeout. Current URL: ${currentUrl}. Expected URL matching /\\/dashboard\\/student/`);
    }
    
    await use(page);
    await context.close();
  }
});

export { expect };