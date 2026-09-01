# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: student-lifecycle.spec.ts >> Integration: Student Lifecycle & Security Boundaries >> Admin can create a new student and verify them in the roster
- Location: tests/e2e/student-lifecycle.spec.ts:5:7

# Error details

```
Error: locator.click: Error: strict mode violation: getByRole('button', { name: /Next/i }) resolved to 2 elements:
    1) <button type="button" class="px-5 py-2 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition">Next: Login & Access →</button> aka getByRole('button', { name: 'Next: Login & Access →' })
    2) <button id="next-logo" aria-haspopup="menu" data-next-mark="true" aria-expanded="false" aria-label="Open Next.js Dev Tools" data-nextjs-dev-tools-button="true" aria-controls="nextjs-dev-tools-menu">…</button> aka getByRole('button', { name: 'Open Next.js Dev Tools' })

Call log:
  - waiting for getByRole('button', { name: /Next/i })

```

# Page snapshot

```yaml
- generic [ref=f1e1]:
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
        - button "Open menu" [ref=f1e135]
        - generic [ref=f1e137]: P
      - main [ref=f1e139]:
        - generic [ref=f1e140]:
          - generic [ref=f1e141]:
            - link "← Students" [ref=f1e142] [cursor=pointer]:
              - /url: /dashboard/admin/students
            - generic [ref=f1e143]: /
            - heading "Add New Student" [level=1] [ref=f1e144]
          - generic [ref=f1e145]:
            - generic [ref=f1e146]:
              - generic [ref=f1e147]:
                - generic [ref=f1e148]: "1"
                - text: Personal & Academic
              - generic [ref=f1e149]: ›
            - generic [ref=f1e151]:
              - generic [ref=f1e152]: "2"
              - text: Login & Access
          - generic [ref=f1e154]:
            - generic [ref=f1e155]:
              - heading "Personal Information" [level=2] [ref=f1e156]
              - generic [ref=f1e157]:
                - generic [ref=f1e158]:
                  - generic [ref=f1e159]: Full Name *
                  - textbox "e.g. Rahul Sharma" [ref=f1e160]: AutoTest Student 17838
                - generic [ref=f1e161]:
                  - generic [ref=f1e162]: Student Code
                  - textbox "e.g. BS2024001" [active] [ref=f1e163]: STU-17838
                - generic [ref=f1e164]:
                  - generic [ref=f1e165]: Date of Birth
                  - textbox [ref=f1e166]
                - generic [ref=f1e167]:
                  - generic [ref=f1e168]: Gender
                  - combobox [ref=f1e169]:
                    - option "Select" [selected]
                    - option "Male"
                    - option "Female"
                    - option "Other"
                - generic [ref=f1e170]:
                  - generic [ref=f1e171]: Student Phone
                  - textbox "10-digit" [ref=f1e172]
                - generic [ref=f1e173]:
                  - generic [ref=f1e174]: Parent WhatsApp
                  - textbox "10-digit" [ref=f1e175]
                - generic [ref=f1e176]:
                  - generic [ref=f1e177]: School Name
                  - textbox [ref=f1e178]
                - generic [ref=f1e179]:
                  - generic [ref=f1e180]: Admission Date
                  - textbox [ref=f1e181]: 2026-08-26
              - generic [ref=f1e182]:
                - generic [ref=f1e183]: Address
                - textbox [ref=f1e184]
              - heading "Academic Details" [level=2] [ref=f1e185]
              - generic [ref=f1e186]:
                - generic [ref=f1e187]:
                  - generic [ref=f1e188]: Class *
                  - combobox [ref=f1e189]:
                    - option "Select class"
                    - option "6" [selected]
                    - option "7"
                    - option "8"
                    - option "9"
                    - option "10"
                    - option "11"
                    - option "12"
                    - option "Dropper"
                - generic [ref=f1e190]:
                  - generic [ref=f1e191]: Stream
                  - combobox [ref=f1e192]:
                    - option "Select" [selected]
                    - option "PCM"
                    - option "PCB"
                    - option "PCMB"
                    - option "Commerce"
                    - option "Arts"
                    - option "Foundation"
                    - option "Other"
                - generic [ref=f1e193]:
                  - generic [ref=f1e194]: Batch
                  - combobox [ref=f1e195]:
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
            - generic [ref=f1e196]:
              - link "Cancel" [ref=f1e197] [cursor=pointer]:
                - /url: /dashboard/admin/students
              - 'button "Next: Login & Access →" [ref=f1e198]'
```

# Test source

```ts
  1  | import { test, expect } from '../fixtures/auth-fixtures';
  2  | 
  3  | test.describe('Integration: Student Lifecycle & Security Boundaries', () => {
  4  | 
  5  |   test('Admin can create a new student and verify them in the roster', async ({ adminPage }) => {
  6  |     const uniqueId = Date.now().toString().slice(-5);
  7  |     const studentName = `AutoTest Student ${uniqueId}`;
  8  |     const studentCode = `STU-${uniqueId}`;
  9  |     const studentEmail = `autotest+${uniqueId}@bansalclasses.com`;
  10 |     const studentPass = `SecureTest123!`;
  11 | 
  12 |     await adminPage.goto('/dashboard/admin/students/create');
  13 |     await adminPage.waitForLoadState('networkidle');
  14 | 
  15 |     // STEP 1: Personal & Academic 
  16 |     // Using placeholder/index locators because custom Field components lack htmlFor associations
  17 |     await adminPage.getByPlaceholder('e.g. Rahul Sharma').fill(studentName);
  18 |     await adminPage.getByPlaceholder('e.g. BS2024001').fill(studentCode);
  19 |     
  20 |     // Select Class (2nd select element on the page, index 1)
  21 |     await adminPage.locator('select').nth(1).selectOption({ index: 1 });
  22 |     
> 23 |     await adminPage.getByRole('button', { name: /Next/i }).click();
     |                                                            ^ Error: locator.click: Error: strict mode violation: getByRole('button', { name: /Next/i }) resolved to 2 elements:
  24 | 
  25 |     // STEP 2: Login & Access
  26 |     await adminPage.getByRole('checkbox', { name: /Create login account now/i }).check();
  27 |     
  28 |     await adminPage.getByPlaceholder('student@example.com').fill(studentEmail);
  29 |     await adminPage.getByPlaceholder('Min 6 characters').fill(studentPass);
  30 | 
  31 |     const responsePromise = adminPage.waitForResponse(response => 
  32 |       response.url().includes('/api/admin/create-student') && response.status() === 201
  33 |     );
  34 |     await adminPage.getByRole('button', { name: /Create Student/i }).click();
  35 |     await responsePromise;
  36 | 
  37 |     // STEP 3: Verification
  38 |     await adminPage.waitForURL(/\/dashboard\/admin\/students(?!\/create)/);
  39 |     await expect(adminPage.getByText(studentName).first()).toBeVisible({ timeout: 10000 });
  40 |   });
  41 | 
  42 |   test('Security Boundary: Authenticated Student cannot access Admin routes', async ({ studentPage }) => {
  43 |     const response = await studentPage.goto('/dashboard/admin');
  44 |     expect(studentPage.url()).not.toContain('/dashboard/admin');
  45 |     
  46 |     const apiBreachAttempt = await studentPage.request.post('/api/admin/manage-exams', {
  47 |       data: { name: 'Hacked Exam' }
  48 |     });
  49 |     expect(apiBreachAttempt.status()).toBe(403);
  50 |   });
  51 | 
  52 |   test('Financial Atomicity: Fee Payment Request and Admin Approval Lifecycle', async ({ adminPage, studentPage }) => {
  53 |     
  54 |     // STEP 0: Dynamically acquire the logged-in student ID
  55 |     const profileRes = await studentPage.request.get('/api/student/profile');
  56 |     const profileData = await profileRes.json();
  57 |     const studentId = profileData.data?.id || profileData.student?.id || profileData.id;
  58 | 
  59 |     // Seed Data via Admin API to guarantee a "Pending" fee exists for testing
  60 |     await adminPage.request.post('/api/admin/add-fee-installment', {
  61 |       data: {
  62 |         student_id: studentId, 
  63 |         installment_no: 99,
  64 |         label: 'E2E Test Fee',
  65 |         due_date: new Date().toISOString().split('T')[0],
  66 |         amount: 5000,
  67 |         status: 'pending'
  68 |       }
  69 |     });
  70 |     
  71 |     // STEP 1: Student requests payment
  72 |     await studentPage.goto('/dashboard/student/fees');
  73 |     await studentPage.waitForLoadState('networkidle');
  74 |     
  75 |     // Accommodate div-based grid cards instead of HTML tables
  76 |     const pendingFeeCard = studentPage.locator('div.bg-white').filter({ hasText: 'E2E Test Fee' }).first();
  77 |     await pendingFeeCard.getByRole('button', { name: /Request Payment Confirmation/i }).click();
  78 |     
  79 |     // Accommodate the textarea placeholder inside the modal
  80 |     await studentPage.getByPlaceholder(/Payment done via/i).fill('TXN-E2E-999');
  81 |     await studentPage.getByRole('button', { name: /Submit Request/i }).click();
  82 |     
  83 |     await expect(pendingFeeCard).toContainText(/Pending review|Requested/i);
  84 | 
  85 |     // STEP 2: Admin approves payment
  86 |     await adminPage.goto('/dashboard/admin/fees');
  87 |     await adminPage.waitForLoadState('networkidle');
  88 |     
  89 |     const adminFeeItem = adminPage.locator('div, tr').filter({ hasText: 'E2E Test Fee' }).first();
  90 |     await adminFeeItem.getByRole('button', { name: /Review/i }).first().click();
  91 |     
  92 |     const modalApprove = adminPage.getByRole('button', { name: /Approve/i }).last();
  93 |     if (await modalApprove.isVisible()) {
  94 |       const approvalResponsePromise = adminPage.waitForResponse(res => res.url().includes('/api/admin/update-fee-installment'));
  95 |       await modalApprove.click();
  96 |       await approvalResponsePromise;
  97 |     }
  98 |   });
  99 | });
```