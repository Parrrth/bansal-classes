# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: student-smoke.spec.ts >> Student smoke >> can open attendance and fees without errors
- Location: tests/e2e/student-smoke.spec.ts:5:7

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.dispatchEvent: Target page, context or browser has been closed
Call log:
  - waiting for getByRole('link', { name: /attendance/i }).first()

```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - generic [ref=e6] [cursor=pointer]:
    - button "Open Next.js Dev Tools" [ref=e7]
    - generic [ref=e11]:
      - button "Open issues overlay" [ref=e12]:
        - generic [ref=e13]:
          - generic [ref=e14]: "0"
          - generic [ref=e15]: "1"
        - generic [ref=e16]: Issue
      - button "Collapse issues badge" [ref=e17]
  - alert [ref=e20]: Stellar Classes — Excellence in Education
  - generic [ref=e22]:
    - generic [ref=e23]: ⚠️
    - generic [ref=e25]:
      - heading "Profile Not Found" [level=2] [ref=e26]
      - paragraph [ref=e27]: Your student profile could not be loaded. This may be a temporary issue — please try again, or contact your administrator.
    - generic [ref=e28]:
      - button "Try Again" [ref=e29]
      - button "Sign Out" [ref=e30]
```

# Test source

```ts
  1  | import { expect, Page, Locator } from '@playwright/test';
  2  | 
  3  | export class StudentShellPage {
  4  |   readonly page: Page;
  5  |   readonly attendanceLink: Locator;
  6  |   readonly feesLink: Locator;
  7  |   readonly examsLink: Locator;
  8  | 
  9  |   constructor(page: Page) {
  10 |     this.page = page;
  11 |     this.attendanceLink = page.getByRole('link', { name: /attendance/i });
  12 |     this.feesLink = page.getByRole('link', { name: /fees/i });
  13 |     this.examsLink = page.getByRole('link', { name: /exams/i });
  14 |   }
  15 | 
  16 |   async ensureLoaded() {
  17 |     await expect(this.page).toHaveURL(/\/dashboard\/student/);
  18 |   }
  19 | 
  20 |   async gotoAttendance() {
> 21 |     await this.attendanceLink.first().dispatchEvent('click');
     |                                       ^ Error: locator.dispatchEvent: Target page, context or browser has been closed
  22 |     await expect(this.page).toHaveURL(/\/dashboard\/student\/attendance/);
  23 |   }
  24 | 
  25 |   async gotoFees() {
  26 |     await this.feesLink.first().dispatchEvent('click');
  27 |     await expect(this.page).toHaveURL(/\/dashboard\/student\/fees/);
  28 |   }
  29 | }
```