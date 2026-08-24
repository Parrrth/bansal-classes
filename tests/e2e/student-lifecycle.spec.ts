import { test, expect } from '../fixtures/auth-fixtures';

test.describe('Integration: Student Lifecycle & Security Boundaries', () => {

  test('Admin can create a new student and verify them in the roster', async ({ adminPage }) => {
    // Generate unique data to prevent database collisions
    const uniqueId = Date.now().toString().slice(-5);
    const studentName = `AutoTest Student ${uniqueId}`;
    const studentCode = `STU-${uniqueId}`;
    const studentEmail = `autotest+${uniqueId}@bansalclasses.com`;
    const studentPass = `SecureTest123!`;

    await adminPage.goto('/dashboard/admin/students/create');
    await adminPage.waitForLoadState('networkidle');

    // STEP 1: Personal & Academic
    await adminPage.getByLabel(/Full Name/i).fill(studentName);
    await adminPage.getByLabel(/Student Code/i).fill(studentCode);
    await adminPage.locator('select').first().selectOption({ index: 1 });
    await adminPage.getByRole('button', { name: /Next: Login & Access/i }).click();

    // STEP 2: Login & Access
    const createLoginCheckbox = adminPage.getByLabel(/Create login account now/i);
    await expect(createLoginCheckbox).toBeVisible();
    if (!(await createLoginCheckbox.isChecked())) {
        await createLoginCheckbox.check();
    }
    
    const emailField = adminPage.getByPlaceholder(/student@example.com/i);
    await expect(emailField).toBeVisible();
    await emailField.fill(studentEmail);
    await adminPage.getByPlaceholder(/Min 6 characters/i).fill(studentPass);

    const responsePromise = adminPage.waitForResponse(response => 
      response.url().includes('/api/admin/create-student') && response.status() === 201
    );

    await adminPage.getByRole('button', { name: /Create Student/i }).click();
    await responsePromise;

    // STEP 3: Verification
    await adminPage.waitForURL(/\/dashboard\/admin\/students(?!\/create)/);
    await adminPage.waitForLoadState('networkidle');
    await expect(adminPage.getByText(studentName).first()).toBeVisible({ timeout: 15000 });
  });

  test('Security Boundary: Authenticated Student cannot access Admin routes', async ({ studentPage }) => {
    // Attempt to breach the admin dashboard using a valid student session
    const response = await studentPage.goto('/dashboard/admin');
    
    // The middleware/requireAdmin layer MUST reject this.
    // It should either redirect away from the admin path or return a 403/404 block.
    expect(studentPage.url()).not.toContain('/dashboard/admin');
    
    // Verify direct API boundary enforcement
    const apiBreachAttempt = await studentPage.request.post('/api/admin/manage-exams', {
      data: { name: 'Hacked Exam' }
    });
    
    expect(apiBreachAttempt.status()).toBe(403);
  });

  test('Financial Atomicity: Fee Payment Request and Admin Approval Lifecycle', async ({ adminPage, studentPage }) => {
    // Note: Assumes a pre-existing fee installment for the E2E student fixture.
    
    // STEP 1: Student requests payment
    await studentPage.goto('/dashboard/student/fees');
    await studentPage.waitForLoadState('networkidle');
    
    // Locate a pending fee and initiate the payment request
    const pendingFeeRow = studentPage.locator('tr').filter({ hasText: 'Pending' }).first();
    await pendingFeeRow.getByRole('button', { name: /Request Payment/i }).click();
    
    // Submit the request
    await studentPage.getByLabel(/Payment Reference/i).fill('TXN-E2E-999');
    await studentPage.getByRole('button', { name: /Submit Request/i }).click();
    
    // Verify student UI updates to requested state
    await expect(pendingFeeRow).toContainText('Requested');

    // STEP 2: Admin approves payment
    await adminPage.goto('/dashboard/admin/fees');
    await adminPage.waitForLoadState('networkidle');
    
    // Locate the specific requested fee
    const requestedFeeRow = adminPage.locator('tr').filter({ hasText: 'Requested' }).first();
    await requestedFeeRow.getByRole('button', { name: /Review/i }).click();
    
    // Approve the transaction
    const approvalResponsePromise = adminPage.waitForResponse(response => 
      response.url().includes('/api/admin/update-fee-installment') && response.status() === 200
    );
    await adminPage.getByRole('button', { name: /Approve/i }).click();
    await approvalResponsePromise;

    // STEP 3: Verify Receipt Generation Availability
    await expect(requestedFeeRow).toContainText('Paid');
    const receiptButton = requestedFeeRow.getByRole('button', { name: /Receipt/i });
    await expect(receiptButton).toBeVisible();
  });
});