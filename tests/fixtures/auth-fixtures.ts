import { test as base } from '@playwright/test';

type AuthFixtures = {
  adminPage: import('@playwright/test').Page;
  studentPage: import('@playwright/test').Page;
};

export const test = base.extend<AuthFixtures>({
  adminPage: async ({ browser }, use) => {
    const context = await browser.newContext();
    const page = await context.newPage();

    await page.goto('/login');
    await page.getByLabel('Email').fill(process.env.E2E_ADMIN_EMAIL || '');
    await page.getByLabel('Password', { exact: true }).fill(process.env.E2E_ADMIN_PASSWORD || '');
    await page.getByRole('button', { name: /log in/i }).click();
    await page.waitForURL(/\/dashboard\/admin/);

    await use(page);
    await context.close();
  },

  studentPage: async ({ browser }, use) => {
    const context = await browser.newContext();
    const page = await context.newPage();

    await page.goto('/login');
    await page.getByLabel('Email').fill(process.env.E2E_STUDENT_EMAIL || '');
    await page.getByLabel('Password').fill(process.env.E2E_STUDENT_PASSWORD || '');
    await page.getByRole('button', { name: /log in/i }).click();
    await page.waitForURL(/\/dashboard\/student/);

    await use(page);
    await context.close();
  },
});

export { expect } from '@playwright/test';
