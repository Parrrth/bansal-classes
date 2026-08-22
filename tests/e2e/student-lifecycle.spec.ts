import { test, expect } from '../fixtures/auth-fixtures';

test.describe('Integration: Student Lifecycle', () => {
  test('Admin can create a new student and verify them in the roster', async ({ adminPage }) => {
    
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
    await adminPage.getByPlaceholder(/Rahul Sharma/i).fill(studentName);
    await adminPage.getByPlaceholder(/BS2024001/i).fill(studentCode);

    const nativeClassSelect = adminPage.locator('select', { hasText: 'Select class' });
    const customClassBtn = adminPage.locator('button', { hasText: 'Select class' });

    if (await nativeClassSelect.isVisible()) {
        await nativeClassSelect.selectOption({ index: 1 });
    } else if (await customClassBtn.isVisible()) {
        await customClassBtn.click();
        await adminPage.waitForTimeout(500); 
        await adminPage.locator('[role="option"]').nth(1).click();
    }

    const nextBtn = adminPage.getByRole('button', { name: /next|continue/i }).first();
    if (await nextBtn.isVisible()) {
        await nextBtn.click();
    } else {
        await adminPage.getByText('Login & Access').click();
    }

    // ==========================================
    // STEP 2: Login & Access
    // ==========================================
    await expect(adminPage.getByText(/Class is required/i)).toBeHidden();
    await adminPage.waitForTimeout(500); 
    
    const createLoginCheckbox = adminPage.getByLabel(/Create login account now/i);
    if (await createLoginCheckbox.isVisible().catch(() => false)) {
        const isChecked = await createLoginCheckbox.isChecked();
        if (!isChecked) await createLoginCheckbox.check();
    }

    await adminPage.getByPlaceholder(/student@example.com/i).fill(studentEmail);
    await adminPage.getByPlaceholder(/Min 6 characters/i).fill(studentPass);

    // Submit the form
    await adminPage.getByRole('button', { name: /Create Student/i }).click();

    // ==========================================
    // STEP 3: Verification & Smart Error Catching
    // ==========================================
    
    // Create a listener for any red error alerts on the UI
    const errorAlert = adminPage.locator('.text-red-500, .bg-red-50, [role="alert"]').filter({ hasText: /violates|error|null|invalid/i }).first();
    
    try {
        // Race condition: Wait for either a successful redirect OR a red error box to appear
        await Promise.race([
            adminPage.waitForURL(/\/dashboard\/admin\/students(?!\/create)/, { timeout: 15000 }),
            errorAlert.waitFor({ state: 'visible', timeout: 15000 }).then(async () => {
                const errText = await errorAlert.innerText();
                throw new Error(`BACKEND REJECTED PAYLOAD: ${errText}`);
            })
        ]);
    } catch (e: any) {
        // If the error was our custom backend rejection, crash the test and print it
        if (e.message.includes('BACKEND REJECTED')) throw e;
        
        // Otherwise, gracefully navigate to the list
        await adminPage.goto('/dashboard/admin/students');
    }

    await adminPage.waitForLoadState('networkidle');
    await expect(adminPage.getByText(studentName).first()).toBeVisible({ timeout: 10000 });
  });
});