# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: student-lifecycle.spec.ts >> Integration: Student Lifecycle & Security Boundaries >> Admin can create a new student and verify them in the roster
- Location: tests/e2e/student-lifecycle.spec.ts:5:7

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
        - generic [ref=f1e127]:
          - paragraph
          - paragraph [ref=f1e128]: admin
        - button "Sign out" [ref=f1e129]
    - generic [ref=f1e132]:
      - banner [ref=f1e133]:
        - button "Open menu" [ref=f1e134]
      - main [ref=f1e138]:
        - generic [ref=f1e139]:
          - generic [ref=f1e140]:
            - link "← Students" [ref=f1e141] [cursor=pointer]:
              - /url: /dashboard/admin/students
            - generic [ref=f1e142]: /
            - heading "Add New Student" [level=1] [ref=f1e143]
          - generic [ref=f1e144]:
            - generic [ref=f1e145]:
              - generic [ref=f1e146]:
                - generic [ref=f1e147]: "1"
                - text: Personal & Academic
              - generic [ref=f1e148]: ›
            - generic [ref=f1e150]:
              - generic [ref=f1e151]: "2"
              - text: Login & Access
          - generic [ref=f1e153]:
            - generic [ref=f1e154]:
              - heading "Personal Information" [level=2] [ref=f1e155]
              - generic [ref=f1e156]:
                - generic [ref=f1e157]:
                  - generic [ref=f1e158]: Full Name *
                  - textbox "e.g. Rahul Sharma" [ref=f1e159]
                - generic [ref=f1e160]:
                  - generic [ref=f1e161]: Student Code
                  - textbox "e.g. BS2024001" [ref=f1e162]
                - generic [ref=f1e163]:
                  - generic [ref=f1e164]: Date of Birth
                  - textbox [ref=f1e165]
                - generic [ref=f1e166]:
                  - generic [ref=f1e167]: Gender
                  - combobox [ref=f1e168]:
                    - option "Select" [selected]
                    - option "Male"
                    - option "Female"
                    - option "Other"
                - generic [ref=f1e169]:
                  - generic [ref=f1e170]: Student Phone
                  - textbox "10-digit" [ref=f1e171]
                - generic [ref=f1e172]:
                  - generic [ref=f1e173]: Parent WhatsApp
                  - textbox "10-digit" [ref=f1e174]
                - generic [ref=f1e175]:
                  - generic [ref=f1e176]: School Name
                  - textbox [ref=f1e177]
                - generic [ref=f1e178]:
                  - generic [ref=f1e179]: Admission Date
                  - textbox [ref=f1e180]: 2026-08-25
              - generic [ref=f1e181]:
                - generic [ref=f1e182]: Address
                - textbox [ref=f1e183]
              - heading "Academic Details" [level=2] [ref=f1e184]
              - generic [ref=f1e185]:
                - generic [ref=f1e186]:
                  - generic [ref=f1e187]: Class *
                  - combobox [ref=f1e188]:
                    - option "Select class" [selected]
                    - option "6"
                    - option "7"
                    - option "8"
                    - option "9"
                    - option "10"
                    - option "11"
                    - option "12"
                    - option "Dropper"
                - generic [ref=f1e189]:
                  - generic [ref=f1e190]: Stream
                  - combobox [ref=f1e191]:
                    - option "Select" [selected]
                    - option "PCM"
                    - option "PCB"
                    - option "PCMB"
                    - option "Commerce"
                    - option "Arts"
                    - option "Foundation"
                    - option "Other"
                - generic [ref=f1e192]:
                  - generic [ref=f1e193]: Batch
                  - combobox [ref=f1e194]:
                    - option "No batch" [selected]
            - generic [ref=f1e195]:
              - link "Cancel" [ref=f1e196] [cursor=pointer]:
                - /url: /dashboard/admin/students
              - 'button "Next: Login & Access →" [ref=f1e197]'
```

# Test source

```ts
  1   | import { test, expect } from '../fixtures/auth-fixtures';
  2   | 
  3   | test.describe('Integration: Student Lifecycle & Security Boundaries', () => {
  4   | 
  5   |   test('Admin can create a new student and verify them in the roster', async ({ adminPage }) => {
  6   |     // Generate unique data to prevent database collisions
  7   |     const uniqueId = Date.now().toString().slice(-5);
  8   |     const studentName = `AutoTest Student ${uniqueId}`;
  9   |     const studentCode = `STU-${uniqueId}`;
  10  |     const studentEmail = `autotest+${uniqueId}@bansalclasses.com`;
  11  |     const studentPass = `SecureTest123!`;
  12  | 
  13  |     await adminPage.goto('/dashboard/admin/students/create');
  14  |     await adminPage.waitForLoadState('networkidle');
  15  | 
  16  |     // STEP 1: Personal & Academic
> 17  |     await adminPage.getByLabel(/Full Name/i).fill(studentName);
      |                                              ^ Error: locator.fill: Target page, context or browser has been closed
  18  |     await adminPage.getByLabel(/Student Code/i).fill(studentCode);
  19  |     await adminPage.locator('select').first().selectOption({ index: 1 });
  20  |     await adminPage.getByRole('button', { name: /Next: Login & Access/i }).click();
  21  | 
  22  |     // STEP 2: Login & Access
  23  |     const createLoginCheckbox = adminPage.getByLabel(/Create login account now/i);
  24  |     await expect(createLoginCheckbox).toBeVisible();
  25  |     if (!(await createLoginCheckbox.isChecked())) {
  26  |         await createLoginCheckbox.check();
  27  |     }
  28  |     
  29  |     const emailField = adminPage.getByPlaceholder(/student@example.com/i);
  30  |     await expect(emailField).toBeVisible();
  31  |     await emailField.fill(studentEmail);
  32  |     await adminPage.getByPlaceholder(/Min 6 characters/i).fill(studentPass);
  33  | 
  34  |     const responsePromise = adminPage.waitForResponse(response => 
  35  |       response.url().includes('/api/admin/create-student') && response.status() === 201
  36  |     );
  37  | 
  38  |     await adminPage.getByRole('button', { name: /Create Student/i }).click();
  39  |     await responsePromise;
  40  | 
  41  |     // STEP 3: Verification
  42  |     await adminPage.waitForURL(/\/dashboard\/admin\/students(?!\/create)/);
  43  |     await adminPage.waitForLoadState('networkidle');
  44  |     await expect(adminPage.getByText(studentName).first()).toBeVisible({ timeout: 15000 });
  45  |   });
  46  | 
  47  |   test('Security Boundary: Authenticated Student cannot access Admin routes', async ({ studentPage }) => {
  48  |     // Attempt to breach the admin dashboard using a valid student session
  49  |     const response = await studentPage.goto('/dashboard/admin');
  50  |     
  51  |     // The middleware/requireAdmin layer MUST reject this.
  52  |     // It should either redirect away from the admin path or return a 403/404 block.
  53  |     expect(studentPage.url()).not.toContain('/dashboard/admin');
  54  |     
  55  |     // Verify direct API boundary enforcement
  56  |     const apiBreachAttempt = await studentPage.request.post('/api/admin/manage-exams', {
  57  |       data: { name: 'Hacked Exam' }
  58  |     });
  59  |     
  60  |     expect(apiBreachAttempt.status()).toBe(403);
  61  |   });
  62  | 
  63  |   test('Financial Atomicity: Fee Payment Request and Admin Approval Lifecycle', async ({ adminPage, studentPage }) => {
  64  |     // Note: Assumes a pre-existing fee installment for the E2E student fixture.
  65  |     
  66  |     // STEP 1: Student requests payment
  67  |     await studentPage.goto('/dashboard/student/fees');
  68  |     await studentPage.waitForLoadState('networkidle');
  69  |     
  70  |     // Locate a pending fee and initiate the payment request
  71  |     const pendingFeeRow = studentPage.locator('tr').filter({ hasText: 'Pending' }).first();
  72  |     await pendingFeeRow.getByRole('button', { name: /Request Payment/i }).click();
  73  |     
  74  |     // Submit the request
  75  |     await studentPage.getByLabel(/Payment Reference/i).fill('TXN-E2E-999');
  76  |     await studentPage.getByRole('button', { name: /Submit Request/i }).click();
  77  |     
  78  |     // Verify student UI updates to requested state
  79  |     await expect(pendingFeeRow).toContainText('Requested');
  80  | 
  81  |     // STEP 2: Admin approves payment
  82  |     await adminPage.goto('/dashboard/admin/fees');
  83  |     await adminPage.waitForLoadState('networkidle');
  84  |     
  85  |     // Locate the specific requested fee
  86  |     const requestedFeeRow = adminPage.locator('tr').filter({ hasText: 'Requested' }).first();
  87  |     await requestedFeeRow.getByRole('button', { name: /Review/i }).click();
  88  |     
  89  |     // Approve the transaction
  90  |     const approvalResponsePromise = adminPage.waitForResponse(response => 
  91  |       response.url().includes('/api/admin/update-fee-installment') && response.status() === 200
  92  |     );
  93  |     await adminPage.getByRole('button', { name: /Approve/i }).click();
  94  |     await approvalResponsePromise;
  95  | 
  96  |     // STEP 3: Verify Receipt Generation Availability
  97  |     await expect(requestedFeeRow).toContainText('Paid');
  98  |     const receiptButton = requestedFeeRow.getByRole('button', { name: /Receipt/i });
  99  |     await expect(receiptButton).toBeVisible();
  100 |   });
  101 | });
```