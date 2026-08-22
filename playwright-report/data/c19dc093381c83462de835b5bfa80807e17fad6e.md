# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: student-lifecycle.spec.ts >> Integration: Student Lifecycle >> Admin can create a new student and verify them in the roster
- Location: tests/e2e/student-lifecycle.spec.ts:4:7

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.fill: Target page, context or browser has been closed
Call log:
  - waiting for getByLabel(/Full Name/i)

```

# Page snapshot

```yaml
- generic [active] [ref=f1e1]:
  - button "Open Next.js Dev Tools" [ref=f1e7] [cursor=pointer]
  - alert [ref=f1e11]
  - generic [ref=f1e12]:
    - complementary [ref=f1e13]:
      - generic [ref=f1e14]:
        - img "Stellar Academy" [ref=f1e15]
        - generic [ref=f1e16]:
          - paragraph [ref=f1e17]: Stellar Academy
          - paragraph [ref=f1e18]: admin Portal
      - navigation [ref=f1e19]:
        - link "Dashboard" [ref=f1e20] [cursor=pointer]:
          - /url: /dashboard/admin
        - link "Students" [ref=f1e28] [cursor=pointer]:
          - /url: /dashboard/admin/students
        - link "Batches" [ref=f1e36] [cursor=pointer]:
          - /url: /dashboard/admin/batches
        - link "Attendance" [ref=f1e42] [cursor=pointer]:
          - /url: /dashboard/admin/attendance
        - link "Exams & Results" [ref=f1e48] [cursor=pointer]:
          - /url: /dashboard/admin/exams
        - link "Fees" [ref=f1e54] [cursor=pointer]:
          - /url: /dashboard/admin/fees
        - link "Timetable" [ref=f1e59] [cursor=pointer]:
          - /url: /dashboard/admin/timetable
        - link "Announcements Has urgent alerts" [ref=f1e64] [cursor=pointer]:
          - /url: /dashboard/admin/announcements
          - generic [ref=f1e70]: Announcements
          - generic "Has urgent alerts" [ref=f1e71]
        - link "Enquiries" [ref=f1e72] [cursor=pointer]:
          - /url: /dashboard/admin/enquiries
        - link "Grievances" [ref=f1e77] [cursor=pointer]:
          - /url: /dashboard/admin/grievances
        - link "Resources" [ref=f1e82] [cursor=pointer]:
          - /url: /dashboard/admin/resources
        - link "Accounts" [ref=f1e87] [cursor=pointer]:
          - /url: /dashboard/admin/student-accounts
        - link "Subjects" [ref=f1e93] [cursor=pointer]:
          - /url: /dashboard/admin/subjects
        - link "Page Editor" [ref=f1e99] [cursor=pointer]:
          - /url: /admin/cms
        - link "Admin Team" [ref=f1e104] [cursor=pointer]:
          - /url: /admin/team
        - link "Superadmin" [ref=f1e112] [cursor=pointer]:
          - /url: /admin/superadmin
        - link "Settings" [ref=f1e118] [cursor=pointer]:
          - /url: /dashboard/admin/settings
      - generic [ref=f1e124]:
        - generic [ref=f1e125]:
          - generic [ref=f1e126]: P
          - generic [ref=f1e127]:
            - paragraph [ref=f1e128]: Platform Superadmin
            - paragraph [ref=f1e129]: admin
        - button "Sign out" [ref=f1e130]
    - generic [ref=f1e133]:
      - banner [ref=f1e134]:
        - generic [ref=f1e135]: P
      - main [ref=f1e137]:
        - generic [ref=f1e138]:
          - generic [ref=f1e139]:
            - link "← Students" [ref=f1e140] [cursor=pointer]:
              - /url: /dashboard/admin/students
            - generic [ref=f1e141]: /
            - heading "Add New Student" [level=1] [ref=f1e142]
          - generic [ref=f1e143]:
            - generic [ref=f1e144]:
              - generic [ref=f1e145]:
                - generic [ref=f1e146]: "1"
                - text: Personal & Academic
              - generic [ref=f1e147]: ›
            - generic [ref=f1e149]:
              - generic [ref=f1e150]: "2"
              - text: Login & Access
          - generic [ref=f1e152]:
            - generic [ref=f1e153]:
              - heading "Personal Information" [level=2] [ref=f1e154]
              - generic [ref=f1e155]:
                - generic [ref=f1e156]:
                  - generic [ref=f1e157]: Full Name *
                  - textbox "e.g. Rahul Sharma" [ref=f1e158]
                - generic [ref=f1e159]:
                  - generic [ref=f1e160]: Student Code
                  - textbox "e.g. BS2024001" [ref=f1e161]
                - generic [ref=f1e162]:
                  - generic [ref=f1e163]: Date of Birth
                  - textbox [ref=f1e164]
                - generic [ref=f1e165]:
                  - generic [ref=f1e166]: Gender
                  - combobox [ref=f1e167]:
                    - option "Select" [selected]
                    - option "Male"
                    - option "Female"
                    - option "Other"
                - generic [ref=f1e168]:
                  - generic [ref=f1e169]: Student Phone
                  - textbox "10-digit" [ref=f1e170]
                - generic [ref=f1e171]:
                  - generic [ref=f1e172]: Parent WhatsApp
                  - textbox "10-digit" [ref=f1e173]
                - generic [ref=f1e174]:
                  - generic [ref=f1e175]: School Name
                  - textbox [ref=f1e176]
                - generic [ref=f1e177]:
                  - generic [ref=f1e178]: Admission Date
                  - textbox [ref=f1e179]: 2026-08-22
              - generic [ref=f1e180]:
                - generic [ref=f1e181]: Address
                - textbox [ref=f1e182]
              - heading "Academic Details" [level=2] [ref=f1e183]
              - generic [ref=f1e184]:
                - generic [ref=f1e185]:
                  - generic [ref=f1e186]: Class *
                  - combobox [ref=f1e187]:
                    - option "Select class" [selected]
                    - option "6"
                    - option "7"
                    - option "8"
                    - option "9"
                    - option "10"
                    - option "11"
                    - option "12"
                    - option "Dropper"
                - generic [ref=f1e188]:
                  - generic [ref=f1e189]: Stream
                  - combobox [ref=f1e190]:
                    - option "Select" [selected]
                    - option "PCM"
                    - option "PCB"
                    - option "PCMB"
                    - option "Commerce"
                    - option "Arts"
                    - option "Foundation"
                    - option "Other"
                - generic [ref=f1e191]:
                  - generic [ref=f1e192]: Batch
                  - combobox [ref=f1e193]:
                    - option "No batch" [selected]
                    - option "10th Foundation (2026-27)"
                    - option "11th NEET (2026-28)"
                    - option "8th Foundation (2026-27)"
                    - option "Class 11 - Science (2025-26)"
                    - option "Dropper Special (2025-26)"
                    - option "Foundation XI (2025-26)"
                    - option "JEE 2026 Batch A"
                    - option "JEE-A (Pinnacle) (2025-26)"
                    - option "JEE-B (Accelerate) (2025-26)"
                    - option "NEET-1 (Ascent) (2025-26)"
            - generic [ref=f1e194]:
              - link "Cancel" [ref=f1e195] [cursor=pointer]:
                - /url: /dashboard/admin/students
              - 'button "Next: Login & Access →" [ref=f1e196]'
```

# Test source

```ts
  1  | import { test, expect } from '../fixtures/auth-fixtures';
  2  | 
  3  | test.describe('Integration: Student Lifecycle', () => {
  4  |   test('Admin can create a new student and verify them in the roster', async ({ adminPage }) => {
  5  |     
  6  |     // Generate unique data to prevent database collisions
  7  |     const uniqueId = Date.now().toString().slice(-5);
  8  |     const studentName = `AutoTest Student ${uniqueId}`;
  9  |     const studentEmail = `autotest+${uniqueId}@bansalclasses.com`;
  10 | 
  11 |     await adminPage.goto('/dashboard/admin/students/create');
  12 |     await adminPage.waitForLoadState('networkidle');
  13 | 
  14 |     // ==========================================
  15 |     // STEP 1: Personal & Academic
  16 |     // ==========================================
  17 |     
  18 |     // Use the exact visible labels from the screenshot
> 19 |     await adminPage.getByLabel(/Full Name/i).fill(studentName);
     |                                              ^ Error: locator.fill: Target page, context or browser has been closed
  20 |     
  21 |     // The screenshot shows email is placed in the Student Code field
  22 |     await adminPage.getByLabel(/Student Code/i).fill(studentEmail);
  23 | 
  24 |     // Proceed to Step 2
  25 |     const nextBtn = adminPage.getByRole('button', { name: /next|continue/i }).first();
  26 |     if (await nextBtn.isVisible()) {
  27 |         await nextBtn.click();
  28 |     } else {
  29 |         await adminPage.getByText('Login & Access').click();
  30 |     }
  31 | 
  32 |     // ==========================================
  33 |     // STEP 2: Login & Access
  34 |     // ==========================================
  35 |     
  36 |     // Check the "Create login account now" box if it exists
  37 |     const createLoginCheckbox = adminPage.getByLabel(/Create login account now/i);
  38 |     if (await createLoginCheckbox.isVisible()) {
  39 |         await createLoginCheckbox.check();
  40 |     }
  41 | 
  42 |     // Submit the wizard
  43 |     await adminPage.getByRole('button', { name: /Create Student/i }).click();
  44 | 
  45 |     // ==========================================
  46 |     // STEP 3: Verification
  47 |     // ==========================================
  48 |     
  49 |     try {
  50 |       await adminPage.waitForURL(/\/dashboard\/admin\/students(?!\/create)/, { timeout: 10000 });
  51 |     } catch {
  52 |       await adminPage.goto('/dashboard/admin/students');
  53 |     }
  54 | 
  55 |     await adminPage.waitForLoadState('networkidle');
  56 |     await expect(adminPage.getByText(studentEmail).first()).toBeVisible({ timeout: 10000 });
  57 |   });
  58 | });
```