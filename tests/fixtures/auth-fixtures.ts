import { test as base, expect, Page } from '@playwright/test';

type AuthFixtures = {
  adminPage: Page;
};

export const test = base.extend<AuthFixtures>({
  adminPage: async ({ browser }, use) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    
    // 1. Navigate to the login page
    await page.goto('/login');
    
    // 2. Fill in the credentials
    await page.getByLabel('Email').fill(process.env.E2E_ADMIN_EMAIL || '');
    
    // Use { exact: true } to prevent confusing the input with the "Show Password" eye icon
    await page.getByLabel('Password', { exact: true }).fill(process.env.E2E_ADMIN_PASSWORD || '');
    
    // 3. Click the submit button using a foolproof CSS selector instead of text matching
    await page.locator('button[type="submit"]').click();
    
    // 4. Wait for the dashboard to load to confirm successful login
    await page.waitForURL(/\/dashboard\/admin/);
    
    // 5. Pass the authenticated page to the test
    await use(page);
    
    // Cleanup
    await context.close();
  },
});

export { expect };