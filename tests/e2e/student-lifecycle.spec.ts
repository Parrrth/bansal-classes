import { test, expect } from '../fixtures/auth-fixtures';

test.describe('Integration: Student Lifecycle', () => {
  test('Admin can create a new student and verify them in the roster', async ({ adminPage }) => {
    
    // Generate unique data to prevent database collisions
    const uniqueId = Date.now().toString().slice(-5);
    const studentName = `AutoTest Student ${uniqueId}`;
    const studentCode = `STU-${uniqueId}`;
    const studentEmail = `autotest+${uniqueId}@bansalclasses.com`;
    const studentPass = `SecureTest123!`;

    await adminPage.goto('/dashboard/admin/students/create');
    await adminPage.waitForLoadState('networkidle');

    // ==========================================
    // STEP 1: Personal & Academic
    // ==========================================
    
    // Fill text inputs using highly resilient placeholders
    await adminPage.getByPlaceholder(/Rahul Sharma/i).fill(studentName);
    await adminPage.getByPlaceholder(/BS2024001/i).fill(studentCode);

    // Dynamically detect and select the mandatory "Class" field
    const nativeClassSelect = adminPage.locator('select', { hasText: 'Select class' });
    const customClassBtn = adminPage.locator('button', { hasText: 'Select class' });

    if (await nativeClassSelect.isVisible()) {
        await nativeClassSelect.selectOption({ index: 1 });
    } else if (await customClassBtn.isVisible()) {
        await customClassBtn.click();
        await adminPage.waitForTimeout(500); 
        await adminPage.locator('[role="option"]').nth(1).click();
    }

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
    
    // Ensure the "Class is required" validation error did NOT pop up
    await expect(adminPage.getByText(/Class is required/i)).toBeHidden();
    await adminPage.waitForTimeout(500); 
    
    // Ensure the login creation checkbox is checked
    const createLoginCheckbox = adminPage.getByLabel(/Create login account now/i);
    if (await createLoginCheckbox.isVisible()) {
        const isChecked = await createLoginCheckbox.isChecked();
        if (!isChecked) await createLoginCheckbox.check();
    }

    // --- THE FIX: Fill the mandatory Login fields ---
    await adminPage.getByPlaceholder(/student@example.com/i).fill(studentEmail);
    await adminPage.getByPlaceholder(/Min 6 characters/i).fill(studentPass);

    // Establish a listener for the API response BEFORE clicking submit
    const responsePromise = adminPage.waitForResponse(response => 
      response.url().includes('/api/admin/create-student') && response.status() === 201,
      { timeout: 15000 }
    );

    // Submit the wizard
    await adminPage.getByRole('button', { name: /Create Student/i }).click();

    // Verify the backend actually saved the data
    await responsePromise;

    // ==========================================
    // STEP 3: Verification
    // ==========================================
    
    try {
      await adminPage.waitForURL(/\/dashboard\/admin\/students(?!\/create)/, { timeout: 10000 });
    } catch {
      await adminPage.goto('/dashboard/admin/students');
    }

    await adminPage.waitForLoadState('networkidle');
    
    // Verify the newly created student's Name appears in the data table
    await expect(adminPage.getByText(studentName).first()).toBeVisible({ timeout: 10000 });
  });
});