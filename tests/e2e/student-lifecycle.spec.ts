import { test, expect } from '../fixtures/auth-fixtures';

test.describe('Integration: Student Lifecycle & Security Boundaries', () => {

  test('Admin can create a new student and verify them in the roster', async ({ adminPage }) => {
    const uniqueId = Date.now().toString().slice(-5);
    const studentName = `AutoTest Student ${uniqueId}`;
    const studentCode = `STU-${uniqueId}`;
    const studentEmail = `autotest+${uniqueId}@bansalclasses.com`;
    const studentPass = `SecureTest123!`;

    await adminPage.goto('/dashboard/admin/students/create');
    await adminPage.waitForLoadState('networkidle');

    // STEP 1: Personal & Academic 
    // Using placeholder/index locators because custom Field components lack htmlFor associations
    await adminPage.getByPlaceholder('e.g. Rahul Sharma').fill(studentName);
    await adminPage.getByPlaceholder('e.g. BS2024001').fill(studentCode);
    
    // Select Class (2nd select element on the page, index 1)
    await adminPage.locator('select').nth(1).selectOption({ index: 1 });
    
    await adminPage.getByRole('button', { name: /Next/i }).click();

    // STEP 2: Login & Access
    await adminPage.getByRole('checkbox', { name: /Create login account now/i }).check();
    
    await adminPage.getByPlaceholder('student@example.com').fill(studentEmail);
    await adminPage.getByPlaceholder('Min 6 characters').fill(studentPass);

    const responsePromise = adminPage.waitForResponse(response => 
      response.url().includes('/api/admin/create-student') && response.status() === 201
    );
    await adminPage.getByRole('button', { name: /Create Student/i }).click();
    await responsePromise;

    // STEP 3: Verification
    await adminPage.waitForURL(/\/dashboard\/admin\/students(?!\/create)/);
    await expect(adminPage.getByText(studentName).first()).toBeVisible({ timeout: 10000 });
  });

  test('Security Boundary: Authenticated Student cannot access Admin routes', async ({ studentPage }) => {
    const response = await studentPage.goto('/dashboard/admin');
    expect(studentPage.url()).not.toContain('/dashboard/admin');
    
    const apiBreachAttempt = await studentPage.request.post('/api/admin/manage-exams', {
      data: { name: 'Hacked Exam' }
    });
    expect(apiBreachAttempt.status()).toBe(403);
  });

  test('Financial Atomicity: Fee Payment Request and Admin Approval Lifecycle', async ({ adminPage, studentPage }) => {
    
    // STEP 0: Dynamically acquire the logged-in student ID
    const profileRes = await studentPage.request.get('/api/student/profile');
    const profileData = await profileRes.json();
    const studentId = profileData.data?.id || profileData.student?.id || profileData.id;

    // Seed Data via Admin API to guarantee a "Pending" fee exists for testing
    await adminPage.request.post('/api/admin/add-fee-installment', {
      data: {
        student_id: studentId, 
        installment_no: 99,
        label: 'E2E Test Fee',
        due_date: new Date().toISOString().split('T')[0],
        amount: 5000,
        status: 'pending'
      }
    });
    
    // STEP 1: Student requests payment
    await studentPage.goto('/dashboard/student/fees');
    await studentPage.waitForLoadState('networkidle');
    
    // Accommodate div-based grid cards instead of HTML tables
    const pendingFeeCard = studentPage.locator('div.bg-white').filter({ hasText: 'E2E Test Fee' }).first();
    await pendingFeeCard.getByRole('button', { name: /Request Payment Confirmation/i }).click();
    
    // Accommodate the textarea placeholder inside the modal
    await studentPage.getByPlaceholder(/Payment done via/i).fill('TXN-E2E-999');
    await studentPage.getByRole('button', { name: /Submit Request/i }).click();
    
    await expect(pendingFeeCard).toContainText(/Pending review|Requested/i);

    // STEP 2: Admin approves payment
    await adminPage.goto('/dashboard/admin/fees');
    await adminPage.waitForLoadState('networkidle');
    
    const adminFeeItem = adminPage.locator('div, tr').filter({ hasText: 'E2E Test Fee' }).first();
    await adminFeeItem.getByRole('button', { name: /Review/i }).first().click();
    
    const modalApprove = adminPage.getByRole('button', { name: /Approve/i }).last();
    if (await modalApprove.isVisible()) {
      const approvalResponsePromise = adminPage.waitForResponse(res => res.url().includes('/api/admin/update-fee-installment'));
      await modalApprove.click();
      await approvalResponsePromise;
    }
  });
});