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
    
    // Fill text inputs
    await adminPage.getByLabel(/Full Name/i).fill(studentName);
    await adminPage.getByLabel(/Student Code/i).fill(studentCode);

    // Select the Class (Native HTML select used in your page)
    await adminPage.locator('select').first().selectOption({ index: 1 });

    // Click the actual Next button to proceed to Step 2
    await adminPage.getByRole('button', { name: /Next: Login & Access/i }).click();

    // ==========================================
    // STEP 2: Login & Access
    // ==========================================
    
    // Check the box to reveal the login fields
    const createLoginCheckbox = adminPage.getByLabel(/Create login account now/i);
    await expect(createLoginCheckbox).toBeVisible();
    if (!(await createLoginCheckbox.isChecked())) {
        await createLoginCheckbox.check();
    }
    
    // Wait for the email field to become visible
    const emailField = adminPage.getByPlaceholder(/student@example.com/i);
    await expect(emailField).toBeVisible();
    
    // Fill the mandatory Login fields
    await emailField.fill(studentEmail);
    await adminPage.getByPlaceholder(/Min 6 characters/i).fill(studentPass);

    // Setup the API listener to catch the successful creation
    const responsePromise = adminPage.waitForResponse(response => 
      response.url().includes('/api/admin/create-student') && response.status() === 201
    );

    // Submit the form
    await adminPage.getByRole('button', { name: /Create Student/i }).click();

    // Verify the backend actually saved the data
    await responsePromise;

    // ==========================================
    // STEP 3: Verification
    // ==========================================
    
    // Wait for the automatic redirect back to the roster
    await adminPage.waitForURL(/\/dashboard\/admin\/students(?!\/create)/);
    await adminPage.waitForLoadState('networkidle');
    
    // Verify the newly created student's Name appears in the data table
    await expect(adminPage.getByText(studentName).first()).toBeVisible({ timeout: 15000 });
  });
});