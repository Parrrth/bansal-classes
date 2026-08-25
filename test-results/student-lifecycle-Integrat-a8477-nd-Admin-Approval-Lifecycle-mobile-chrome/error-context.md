# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: student-lifecycle.spec.ts >> Integration: Student Lifecycle & Security Boundaries >> Financial Atomicity: Fee Payment Request and Admin Approval Lifecycle
- Location: tests/e2e/student-lifecycle.spec.ts:63:7

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.click: Target page, context or browser has been closed
Call log:
  - waiting for locator('tr').filter({ hasText: 'Pending' }).first().getByRole('button', { name: /Request Payment/i })

```

# Page snapshot

```yaml
- generic [active] [ref=f1e1]:
  - generic [ref=f1e6] [cursor=pointer]:
    - button "Open Next.js Dev Tools" [ref=f1e7]
    - generic [ref=f1e11]:
      - button "Open issues overlay" [ref=f1e12]:
        - generic [ref=f1e13]:
          - generic [ref=f1e14]: "0"
          - generic [ref=f1e15]: "1"
        - generic [ref=f1e16]: Issue
      - button "Collapse issues badge" [ref=f1e17]
  - alert [ref=f1e20]
  - generic [ref=f1e22]:
    - generic [ref=f1e23]: ⚠️
    - generic [ref=f1e25]:
      - heading "Profile Not Found" [level=2] [ref=f1e26]
      - paragraph [ref=f1e27]: Your student profile could not be loaded. This may be a temporary issue — please try again, or contact your administrator.
    - generic [ref=f1e28]:
      - button "Try Again" [ref=f1e29]
      - button "Sign Out" [ref=f1e30]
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
  17  |     await adminPage.getByLabel(/Full Name/i).fill(studentName);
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
> 72  |     await pendingFeeRow.getByRole('button', { name: /Request Payment/i }).click();
      |                                                                           ^ Error: locator.click: Target page, context or browser has been closed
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