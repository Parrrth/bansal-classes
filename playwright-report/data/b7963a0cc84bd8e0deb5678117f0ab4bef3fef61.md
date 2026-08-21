# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: admin-smoke.spec.ts >> Admin smoke >> can open attendance and exams without errors
- Location: tests/e2e/admin-smoke.spec.ts:5:7

# Error details

```
TimeoutError: page.waitForURL: Timeout 15000ms exceeded.
=========================== logs ===========================
waiting for navigation until "load"
  navigated to "http://localhost:3000/portal"
  navigated to "http://localhost:3000/portal"
============================================================
```

# Page snapshot

```yaml
- generic [active] [ref=f1e1]:
  - generic [ref=f1e2]:
    - generic [ref=f1e3]:
      - generic [ref=f1e4]:
        - img "Stellar Academy" [ref=f1e5]
        - heading "Stellar Academy" [level=1] [ref=f1e6]
        - paragraph [ref=f1e7]: Excellence in Every Classroom
      - generic [ref=f1e8]:
        - generic [ref=f1e9]: Attendance & exam tracking
        - generic [ref=f1e14]: Fee management & receipts
        - generic [ref=f1e19]: Timetable & study resources
        - generic [ref=f1e24]: Student & admin portals
      - paragraph [ref=f1e29]: © 2026 Stellar Academy
    - generic [ref=f1e31]:
      - generic [ref=f1e32]:
        - button "Student" [ref=f1e33]
        - button "Admin" [ref=f1e37]
      - heading "Student login" [level=2] [ref=f1e41]
      - paragraph [ref=f1e42]: Access your portal to view attendance, exams and fees.
      - generic [ref=f1e43]:
        - generic [ref=f1e44]:
          - generic [ref=f1e45]: Student email
          - textbox "Student email" [ref=f1e46]:
            - /placeholder: student@institute.com
        - generic [ref=f1e47]:
          - generic [ref=f1e48]:
            - generic [ref=f1e49]: Password
            - link "Forgot password?" [ref=f1e50] [cursor=pointer]:
              - /url: /reset-password/request
          - generic [ref=f1e51]:
            - textbox "Password" [ref=f1e52]:
              - /placeholder: ••••••••
            - button "Show password" [ref=f1e53]
        - button "Sign in as Student" [ref=f1e57]
  - button "Open Next.js Dev Tools" [ref=f1e63] [cursor=pointer]
  - alert [ref=f1e67]
```

# Test source

```ts
  1  | import { test as base, expect, Page } from '@playwright/test';
  2  | 
  3  | type AuthFixtures = {
  4  |   adminPage: Page;
  5  | };
  6  | 
  7  | export const test = base.extend<AuthFixtures>({
  8  |   adminPage: async ({ browser }, use) => {
  9  |     const email = process.env.E2E_ADMIN_EMAIL;
  10 |     const password = process.env.E2E_ADMIN_PASSWORD;
  11 | 
  12 |     if (!email || !password) {
  13 |       throw new Error(
  14 |         'Missing E2E credentials: Ensure E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD are set in your .env.local file.'
  15 |       );
  16 |     }
  17 | 
  18 |     const context = await browser.newContext();
  19 |     const page = await context.newPage();
  20 | 
  21 |     // Navigate to login
  22 |     await page.goto('/login');
  23 | 
  24 |     // Fill credentials
  25 |     await page.getByLabel('Email').fill(email);
  26 |     await page.getByLabel('Password', { exact: true }).fill(password);
  27 | 
  28 |     // Submit form
  29 |     await page.locator('button[type="submit"]').click();
  30 | 
  31 |     // Check for explicit error messages on the screen
  32 |     const errorLocator = page.getByText(/invalid/i);
  33 |     if (await errorLocator.isVisible({ timeout: 2500 }).catch(() => false)) {
  34 |       throw new Error(`Login failed on UI for user: ${email}. Please check test account credentials.`);
  35 |     }
  36 | 
  37 |     // Wait for redirection to the admin dashboard
> 38 |     await page.waitForURL(/\/dashboard\/admin/, { timeout: 15000 });
     |                ^ TimeoutError: page.waitForURL: Timeout 15000ms exceeded.
  39 | 
  40 |     await use(page);
  41 | 
  42 |     await context.close();
  43 |   },
  44 | });
  45 | 
  46 | export { expect };
```