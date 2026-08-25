# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: admin-smoke.spec.ts >> Admin smoke >> can open attendance and exams without errors
- Location: tests/e2e/admin-smoke.spec.ts:5:7

# Error details

```
Error: no runtime errors in module

expect(received).toHaveLength(expected)

Expected length: 0
Received length: 8
Received array:  [[Error: Failed to load resource: the server responded with a status of 403 (Forbidden)], [Error: Failed to load resource: the server responded with a status of 403 (Forbidden)], [Error: Failed to load resource: the server responded with a status of 500 ()], [Error: Failed to load resource: the server responded with a status of 500 ()], [Error: Failed to load resource: the server responded with a status of 500 ()], [Error: Failed to load resource: the server responded with a status of 500 ()], [Error: Failed to load resource: the server responded with a status of 500 ()], [Error: Failed to load resource: the server responded with a status of 500 ()]]
```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - button "Open Next.js Dev Tools" [ref=e7] [cursor=pointer]
  - alert [ref=e11]: Stellar Classes — Excellence in Education
  - generic [ref=e12]:
    - complementary [ref=e13]:
      - generic [ref=e14]:
        - img "Stellar Academy" [ref=e15]
        - generic [ref=e16]:
          - paragraph [ref=e17]: Stellar Academy
          - paragraph [ref=e18]: admin Portal
      - navigation [ref=e19]:
        - link "Dashboard" [ref=e20] [cursor=pointer]:
          - /url: /dashboard/admin
        - link "Students" [ref=e28] [cursor=pointer]:
          - /url: /dashboard/admin/students
        - link "Batches" [ref=e36] [cursor=pointer]:
          - /url: /dashboard/admin/batches
        - link "Attendance" [ref=e42] [cursor=pointer]:
          - /url: /dashboard/admin/attendance
        - link "Exams & Results" [ref=e48] [cursor=pointer]:
          - /url: /dashboard/admin/exams
        - link "Fees" [ref=e54] [cursor=pointer]:
          - /url: /dashboard/admin/fees
        - link "Timetable" [ref=e59] [cursor=pointer]:
          - /url: /dashboard/admin/timetable
        - link "Announcements Has urgent alerts" [ref=e64] [cursor=pointer]:
          - /url: /dashboard/admin/announcements
          - generic [ref=e70]: Announcements
          - generic "Has urgent alerts" [ref=e71]
        - link "Enquiries" [ref=e72] [cursor=pointer]:
          - /url: /dashboard/admin/enquiries
        - link "Grievances" [ref=e77] [cursor=pointer]:
          - /url: /dashboard/admin/grievances
        - link "Resources" [ref=e82] [cursor=pointer]:
          - /url: /dashboard/admin/resources
        - link "Accounts" [ref=e87] [cursor=pointer]:
          - /url: /dashboard/admin/student-accounts
        - link "Subjects" [ref=e93] [cursor=pointer]:
          - /url: /dashboard/admin/subjects
        - link "Page Editor" [ref=e99] [cursor=pointer]:
          - /url: /admin/cms
        - link "Admin Team" [ref=e104] [cursor=pointer]:
          - /url: /admin/team
        - link "Superadmin" [ref=e112] [cursor=pointer]:
          - /url: /admin/superadmin
        - link "Settings" [ref=e118] [cursor=pointer]:
          - /url: /dashboard/admin/settings
      - generic [ref=e124]:
        - generic [ref=e127]:
          - paragraph
          - paragraph [ref=e128]: admin
        - button "Sign out" [ref=e129]
    - generic [ref=e132]:
      - banner [ref=e133]:
        - button "Open menu" [ref=e134]
      - main [ref=e138]:
        - generic [ref=e139]:
          - generic [ref=e140]:
            - generic [ref=e141]:
              - heading "Attendance" [level=1] [ref=e142]
              - paragraph [ref=e143]: Mark daily batch attendance
            - link "View History →" [ref=e144] [cursor=pointer]:
              - /url: /dashboard/admin/attendance/history
          - generic [ref=e145]:
            - heading "Select Session" [level=2] [ref=e146]
            - generic [ref=e147]:
              - generic [ref=e148]:
                - generic [ref=e149]: Batch *
                - combobox [ref=e150]:
                  - option "Select batch…" [selected]
              - generic [ref=e151]:
                - generic [ref=e152]: Date *
                - textbox [ref=e153]: 2026-08-25
              - generic [ref=e154]:
                - generic [ref=e155]: Subject (optional)
                - textbox "e.g. Physics" [ref=e156]
          - generic [ref=e157]:
            - paragraph [ref=e158]: ✅
            - paragraph [ref=e159]: Select a batch to begin
            - paragraph [ref=e160]: Choose batch, date and subject above
```

# Test source

```ts
  1  | import { test, expect } from '../fixtures/auth-fixtures';
  2  | import { AdminShellPage } from '../pages/dashboard/AdminShellPage';
  3  | 
  4  | test.describe('Admin smoke', () => {
  5  |   test('can open attendance and exams without errors', async ({ adminPage }) => {
  6  |     const shell = new AdminShellPage(adminPage);
  7  |     await shell.ensureLoaded();
  8  | 
  9  |     const modules = [
  10 |       shell.gotoAttendance.bind(shell),
  11 |       shell.gotoExams.bind(shell),
  12 |     ];
  13 | 
  14 |     for (const goto of modules) {
  15 |       const errors: Error[] = [];
  16 |       adminPage.on('pageerror', (e) => errors.push(e));
  17 |       adminPage.on('console', (msg) => {
  18 |         if (msg.type() === 'error') errors.push(new Error(msg.text()));
  19 |       });
  20 | 
  21 |       await goto();
  22 | 
> 23 |       expect(errors, 'no runtime errors in module').toHaveLength(0);
     |                                                     ^ Error: no runtime errors in module
  24 |     }
  25 |   });
  26 | });
  27 | 
```