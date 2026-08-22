# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: student-lifecycle.spec.ts >> Integration: Student Lifecycle >> Admin can create a new student and verify them in the roster
- Location: tests/e2e/student-lifecycle.spec.ts:4:7

# Error details

```
TimeoutError: page.waitForResponse: Timeout 15000ms exceeded while waiting for event "response"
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
        - generic [ref=f1e125]:
          - generic [ref=f1e126]: P
          - generic [ref=f1e127]:
            - paragraph [ref=f1e128]: Platform Superadmin
            - paragraph [ref=f1e129]: admin
        - button "Sign out" [ref=f1e130]
    - generic [ref=f1e133]:
      - banner [ref=f1e134]:
        - generic [ref=f1e135]: P
      - main [ref=f1e137]:
        - generic [ref=f1e138]:
          - generic [ref=f1e139]:
            - link "← Students" [ref=f1e140] [cursor=pointer]:
              - /url: /dashboard/admin/students
            - generic [ref=f1e141]: /
            - heading "Add New Student" [level=1] [ref=f1e142]
          - generic [ref=f1e143]:
            - generic [ref=f1e144]:
              - generic [ref=f1e145]:
                - generic [ref=f1e146]: "1"
                - text: Personal & Academic
              - generic [ref=f1e147]: ›
            - generic [ref=f1e149]:
              - generic [ref=f1e150]: "2"
              - text: Login & Access
          - generic [ref=f1e152]:
            - generic [ref=f1e153]:
              - heading "Login & Access" [level=2] [ref=f1e154]
              - generic [ref=f1e155] [cursor=pointer]:
                - checkbox "Create login account now Creates an auth account linked to this student. You can also do this later from Student Accounts." [checked] [ref=f1e156]
                - generic [ref=f1e157]:
                  - paragraph [ref=f1e158]: Create login account now
                  - paragraph [ref=f1e159]: Creates an auth account linked to this student. You can also do this later from Student Accounts.
              - generic [ref=f1e160]:
                - generic [ref=f1e161]:
                  - generic [ref=f1e162]:
                    - generic [ref=f1e163]: Login Email *
                    - textbox "student@example.com" [ref=f1e164]: autotest+35243@bansalclasses.com
                  - generic [ref=f1e165]:
                    - generic [ref=f1e166]: Temp Password *
                    - textbox "Min 6 characters" [ref=f1e167]: SecureTest123!
                - generic [ref=f1e168]:
                  - generic [ref=f1e169]:
                    - checkbox "Login enabled" [checked] [ref=f1e170]
                    - text: Login enabled
                  - generic [ref=f1e171]:
                    - checkbox "Force password change on first login" [checked] [ref=f1e172]
                    - text: Force password change on first login
              - generic [ref=f1e173]:
                - generic [ref=f1e174]: Account Status
                - combobox [ref=f1e175]:
                  - option "Active" [selected]
                  - option "Suspended"
                  - option "Left"
            - generic [ref=f1e176]: null value in column "tenant_id" of relation "students" violates not-null constraint
            - generic [ref=f1e177]:
              - button "← Back" [ref=f1e178]
              - button "Create Student" [ref=f1e179]
```

# Test source

```ts
  1  | import { test, expect } from '../fixtures/auth-fixtures';
  2  | 
  3  | test.describe('Integration: Student Lifecycle', () => {
  4  |   test('Admin can create a new student and verify them in the roster', async ({ adminPage }) => {
  5  |     
  6  |     // Generate unique data to prevent database collisions
  7  |     const uniqueId = Date.now().toString().slice(-5);
  8  |     const studentName = `AutoTest Student ${uniqueId}`;
  9  |     const studentCode = `STU-${uniqueId}`;
  10 |     const studentEmail = `autotest+${uniqueId}@bansalclasses.com`;
  11 |     const studentPass = `SecureTest123!`;
  12 | 
  13 |     await adminPage.goto('/dashboard/admin/students/create');
  14 |     await adminPage.waitForLoadState('networkidle');
  15 | 
  16 |     // ==========================================
  17 |     // STEP 1: Personal & Academic
  18 |     // ==========================================
  19 |     
  20 |     // Fill text inputs using highly resilient placeholders
  21 |     await adminPage.getByPlaceholder(/Rahul Sharma/i).fill(studentName);
  22 |     await adminPage.getByPlaceholder(/BS2024001/i).fill(studentCode);
  23 | 
  24 |     // Dynamically detect and select the mandatory "Class" field
  25 |     const nativeClassSelect = adminPage.locator('select', { hasText: 'Select class' });
  26 |     const customClassBtn = adminPage.locator('button', { hasText: 'Select class' });
  27 | 
  28 |     if (await nativeClassSelect.isVisible()) {
  29 |         await nativeClassSelect.selectOption({ index: 1 });
  30 |     } else if (await customClassBtn.isVisible()) {
  31 |         await customClassBtn.click();
  32 |         await adminPage.waitForTimeout(500); 
  33 |         await adminPage.locator('[role="option"]').nth(1).click();
  34 |     }
  35 | 
  36 |     // Proceed to Step 2
  37 |     const nextBtn = adminPage.getByRole('button', { name: /next|continue/i }).first();
  38 |     if (await nextBtn.isVisible()) {
  39 |         await nextBtn.click();
  40 |     } else {
  41 |         await adminPage.getByText('Login & Access').click();
  42 |     }
  43 | 
  44 |     // ==========================================
  45 |     // STEP 2: Login & Access
  46 |     // ==========================================
  47 |     
  48 |     // Ensure the "Class is required" validation error did NOT pop up
  49 |     await expect(adminPage.getByText(/Class is required/i)).toBeHidden();
  50 |     await adminPage.waitForTimeout(500); 
  51 |     
  52 |     // Ensure the login creation checkbox is checked
  53 |     const createLoginCheckbox = adminPage.getByLabel(/Create login account now/i);
  54 |     if (await createLoginCheckbox.isVisible()) {
  55 |         const isChecked = await createLoginCheckbox.isChecked();
  56 |         if (!isChecked) await createLoginCheckbox.check();
  57 |     }
  58 | 
  59 |     // --- THE FIX: Fill the mandatory Login fields ---
  60 |     await adminPage.getByPlaceholder(/student@example.com/i).fill(studentEmail);
  61 |     await adminPage.getByPlaceholder(/Min 6 characters/i).fill(studentPass);
  62 | 
  63 |     // Establish a listener for the API response BEFORE clicking submit
> 64 |     const responsePromise = adminPage.waitForResponse(response => 
     |                                       ^ TimeoutError: page.waitForResponse: Timeout 15000ms exceeded while waiting for event "response"
  65 |       response.url().includes('/api/admin/create-student') && response.status() === 201,
  66 |       { timeout: 15000 }
  67 |     );
  68 | 
  69 |     // Submit the wizard
  70 |     await adminPage.getByRole('button', { name: /Create Student/i }).click();
  71 | 
  72 |     // Verify the backend actually saved the data
  73 |     await responsePromise;
  74 | 
  75 |     // ==========================================
  76 |     // STEP 3: Verification
  77 |     // ==========================================
  78 |     
  79 |     try {
  80 |       await adminPage.waitForURL(/\/dashboard\/admin\/students(?!\/create)/, { timeout: 10000 });
  81 |     } catch {
  82 |       await adminPage.goto('/dashboard/admin/students');
  83 |     }
  84 | 
  85 |     await adminPage.waitForLoadState('networkidle');
  86 |     
  87 |     // Verify the newly created student's Name appears in the data table
  88 |     await expect(adminPage.getByText(studentName).first()).toBeVisible({ timeout: 10000 });
  89 |   });
  90 | });
```