# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: admin-smoke.spec.ts >> Admin smoke >> can open attendance and exams without errors
- Location: tests/e2e/admin-smoke.spec.ts:5:7

# Error details

```
Error: locator.click: Element is outside of the viewport
Call log:
  - waiting for getByRole('link', { name: /attendance/i })
    - locator resolved to <a href="/dashboard/admin/attendance" class="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-medium transition-all text-gray-600 hover:text-gray-900 hover:bg-gray-100">…</a>
  - attempting click action
    - scrolling into view if needed
    - done scrolling

```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - button "Open Next.js Dev Tools" [ref=e7] [cursor=pointer]
  - alert [ref=e11]: Stellar Classes — Excellence in Education
  - generic [ref=e12]:
    - complementary [ref=e13]:
      - generic [ref=e15]:
        - paragraph [ref=e16]: Stellar Academy
        - paragraph [ref=e17]: superadmin
      - navigation [ref=e18]:
        - generic [ref=e19]:
          - paragraph [ref=e20]: Management
          - generic [ref=e21]:
            - link "Dashboard" [ref=e22] [cursor=pointer]:
              - /url: /dashboard/admin
            - link "Students" [ref=e29] [cursor=pointer]:
              - /url: /dashboard/admin/students
            - link "Batches" [ref=e36] [cursor=pointer]:
              - /url: /dashboard/admin/batches
            - link "Attendance" [ref=e40] [cursor=pointer]:
              - /url: /dashboard/admin/attendance
            - link "Exams" [ref=e45] [cursor=pointer]:
              - /url: /dashboard/admin/exams
            - link "Fees" [ref=e50] [cursor=pointer]:
              - /url: /dashboard/admin/fees
        - generic [ref=e54]:
          - paragraph [ref=e55]: Content & Comms
          - generic [ref=e56]:
            - link "Announcements" [ref=e57] [cursor=pointer]:
              - /url: /admin/announcements
            - link "Website CMS" [ref=e62] [cursor=pointer]:
              - /url: /admin/cms
        - generic [ref=e67]:
          - paragraph [ref=e68]: Administration
          - generic [ref=e69]:
            - link "Team" [ref=e70] [cursor=pointer]:
              - /url: /admin/team
            - link "Admin Accounts" [ref=e84] [cursor=pointer]:
              - /url: /admin/superadmin
            - link "Settings" [ref=e91] [cursor=pointer]:
              - /url: /dashboard/admin/settings
      - generic [ref=e96]:
        - generic [ref=e97]:
          - generic [ref=e98]: PS
          - generic [ref=e99]:
            - paragraph [ref=e100]: Platform Superadmin
            - paragraph [ref=e101]: superadmin
        - button "Sign out" [ref=e102]
    - generic [ref=e106]:
      - banner [ref=e107]:
        - button "Open menu" [ref=e108]
        - paragraph [ref=e110]: Admin Accounts
        - generic [ref=e111]: PS
      - main [ref=e112]
    - navigation [ref=e115]:
      - link "Home" [ref=e116] [cursor=pointer]:
        - /url: /dashboard/admin
      - link "Students" [ref=e123] [cursor=pointer]:
        - /url: /dashboard/admin/students
      - link "Attend." [ref=e130] [cursor=pointer]:
        - /url: /dashboard/admin/attendance
      - link "Exams" [ref=e135] [cursor=pointer]:
        - /url: /dashboard/admin/exams
```

# Test source

```ts
  1  | import { expect, Page, Locator } from '@playwright/test';
  2  | 
  3  | export class AdminShellPage {
  4  |   readonly page: Page;
  5  |   readonly attendanceLink: Locator;
  6  |   readonly examsLink: Locator;
  7  | 
  8  |   constructor(page: Page) {
  9  |     this.page = page;
  10 |     this.attendanceLink = page.getByRole('link', { name: /attendance/i });
  11 |     this.examsLink = page.getByRole('link', { name: /exams/i });
  12 |   }
  13 | 
  14 |   async ensureLoaded() {
  15 |     await expect(this.page).toHaveURL(/\/admin/);
  16 |   }
  17 | 
  18 |   async gotoAttendance() {
  19 |     // force: true bypasses the mobile viewport check for hidden sidebars
> 20 |     await this.attendanceLink.click({ force: true });
     |                               ^ Error: locator.click: Element is outside of the viewport
  21 |     await expect(this.page).toHaveURL(/\/admin\/attendance/);
  22 |   }
  23 | 
  24 |   async gotoExams() {
  25 |     // force: true bypasses the mobile viewport check for hidden sidebars
  26 |     await this.examsLink.click({ force: true });
  27 |     await expect(this.page).toHaveURL(/\/admin\/exams/);
  28 |   }
  29 | }
```