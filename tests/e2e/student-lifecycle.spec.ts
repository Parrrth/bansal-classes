import { test, expect } from '../fixtures/auth-fixtures';

test.describe('Integration: Student Lifecycle', () => {
  test('Admin can create a new student and verify them in the roster', async ({ adminPage }) => {
    
    // Generate unique data to prevent database collisions
    const uniqueId = Date.now().toString().slice(-5);
    const studentName = `AutoTest Student ${uniqueId}`;
    const studentEmail = `autotest+${uniqueId}@bansalclasses.com`;

    await adminPage.goto('/dashboard/admin/students/create');
    await adminPage.waitForLoadState('networkidle');

    // ==========================================
    // STEP 1: Personal & Academic
    // ==========================================
    
    // Use the exact visible labels from the screenshot
    await adminPage.getByLabel(/Full Name/i).fill(studentName);
    
    // The screenshot shows email is placed in the Student Code field
    await adminPage.getByLabel(/Student Code/i).fill(studentEmail);

    // Proceed to Step 2
    const nextBtn = adminPage.getByRole('button', { name: /next|continue/i }).first();
    if (await nextBtn.isVisible()) {
        await nextBtn.click();
    } else {
        await adminPage.getByText('Login & Access').click();
    }

    // ==========================================
    // STEP 2: Login & Access
    // ==========================================
    
    // Check the "Create login account now" box if it exists
    const createLoginCheckbox = adminPage.getByLabel(/Create login account now/i);
    if (await createLoginCheckbox.isVisible()) {
        await createLoginCheckbox.check();
    }

    // Submit the wizard
    await adminPage.getByRole('button', { name: /Create Student/i }).click();

    // ==========================================
    // STEP 3: Verification
    // ==========================================
    
    try {
      await adminPage.waitForURL(/\/dashboard\/admin\/students(?!\/create)/, { timeout: 10000 });
    } catch {
      await adminPage.goto('/dashboard/admin/students');
    }

    await adminPage.waitForLoadState('networkidle');
    await expect(adminPage.getByText(studentEmail).first()).toBeVisible({ timeout: 10000 });
  });
});