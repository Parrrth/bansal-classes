# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: student-lifecycle.spec.ts >> Integration: Student Lifecycle & Security Boundaries >> Financial Atomicity: Fee Payment Request and Admin Approval Lifecycle
- Location: tests/e2e/student-lifecycle.spec.ts:52:7

# Error details

```
Error: expect(locator).toContainText(expected) failed

Locator: locator('div.bg-white').filter({ hasText: 'E2E Test Fee' }).first()
Expected pattern: /Pending review|Requested/i
Received string:  "E2E Test FeependingNONEDue: 26 Aug 2026₹5,000Request Payment Confirmation"
Timeout: 5000ms

Call log:
  - Expect "toContainText" with timeout 5000ms
  - waiting for locator('div.bg-white').filter({ hasText: 'E2E Test Fee' }).first()
    2 × locator resolved to <div class="bg-white border border-gray-200 rounded-2xl overflow-hidden">…</div>
      - unexpected value "E2E Test FeependingNONEDue: 26 Aug 2026₹5,000Requesting…"
    12 × locator resolved to <div class="bg-white border border-gray-200 rounded-2xl overflow-hidden">…</div>
       - unexpected value "E2E Test FeependingNONEDue: 26 Aug 2026₹5,000Request Payment Confirmation"

```

```yaml
- paragraph: E2E Test Fee
- text: pending NONE
- paragraph: "Due: 26 Aug 2026"
- paragraph: ₹5,000
- button "Request Payment Confirmation"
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
  23 |     await adminPage.getByRole('button', { name: /Next/i }).click();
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
> 83 |     await expect(pendingFeeCard).toContainText(/Pending review|Requested/i);
     |                                  ^ Error: expect(locator).toContainText(expected) failed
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