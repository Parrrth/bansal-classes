# Playwright Master Plan (Beginner Friendly)

This file explains how to add and use Playwright tests for this project.

The goal is simple:
- Make sure the important pages of the website keep working.
- Catch bugs like broken buttons, wrong redirects, or JavaScript errors.
- Give you clear steps you can run yourself.

## 1. What Playwright is

Playwright is a tool that opens a browser (like Chrome), clicks around your site, and checks that things work. Think of it as a robot student or robot admin using your app.

You write small test files. Each test says things like:
- "go to /login"
- "type this email and password"
- "click Log in"
- "check that the admin dashboard opened"

If something is broken, the test fails and tells you where.

---

## 2. Before you start

You need:
- Node.js installed (this project already uses it).
- `npm install` already run once.
- Your `.env.local` set up so the app can run locally.
- One test admin user in your Supabase project (email + password you know).

If you can run:

```bash
npm run dev
```

and open `http://localhost:3000` in the browser, you are ready.

---

## 3. Installing Playwright (packages)

This repo already has Playwright listed in `package.json` under `devDependencies`.
So normally you just need to install all dependencies:

```bash
npm install
```

If you want to reinstall specifically for Playwright, you can also run:

```bash
npm install --save-dev @playwright/test
npx playwright install --with-deps
```

**Success looks like:**
- No red errors in the terminal.
- A message that browsers were installed (Chromium, etc.).

**Failure looks like:**
- Terminal errors about permissions or no space.
- Fix by re-running the command or checking your internet connection.

---

## 4. New files added for you

On the `playwright-setup` branch, these files now exist:

- `playwright.config.ts` – main Playwright settings.
- `tests/fixtures/auth-fixtures.ts` – helper to log in as an admin.
- `tests/pages/dashboard/AdminShellPage.ts` – "page object" for admin dashboard navigation.
- `tests/e2e/admin-smoke.spec.ts` – first test file that opens Attendance and Exams.
- `.github/workflows/e2e-playwright.yml` – GitHub Actions workflow to run tests in CI.

You do **not** need to understand every line of these files right away. You mostly need to know how to run them and what to change for your own data.

---

## 5. Environment variables for tests

The login fixture uses these environment variables:

- `E2E_ADMIN_EMAIL`
- `E2E_ADMIN_PASSWORD`

Locally, add these to your `.env.local` (do not commit this file):

```bash
E2E_ADMIN_EMAIL=you@example.com
E2E_ADMIN_PASSWORD=your-password
```

Use a real admin user that exists in Supabase.

**Success looks like:**
- You can log in with this email/password manually on `/login`.

**Failure looks like:**
- Tests will get stuck on the login page or fail with a timeout.
- Fix by correcting the email/password in `.env.local` and Supabase.

---

## 6. How to run the tests locally

1. In one terminal, start the app:

```bash
npm run dev
```

2. In another terminal, run the tests:

```bash
npx playwright test
```

Playwright will:
- Start a browser in the background.
- Go to `/login`.
- Log in as the admin.
- Open the admin dashboard.
- Click to Attendance and Exams.
- Fail if it sees any JavaScript errors in the console.

**Success looks like:**
- Terminal shows green checkmarks for `Admin smoke` test.
- No big error stack traces.

**Failure looks like:**
- Red test output.
- Messages about timeouts, missing selectors, or navigation errors.

You can re-run just this one test file with:

```bash
npx playwright test tests/e2e/admin-smoke.spec.ts
```

---

## 7. Understanding the basic test flow

The test file `tests/e2e/admin-smoke.spec.ts` does:

- Uses the login fixture from `auth-fixtures.ts` to get an `adminPage` that is already logged in.
- Wraps some admin navigation in a class `AdminShellPage` so the test code stays simple.
- Listens for browser errors and fails if it sees any.

You do **not** need to deeply edit this right now. You can extend it later.

---

## 8. Where to add more tests

Later, you can add more files in `tests/e2e/`, like:

- `admin-students.spec.ts` – tests for creating/editing students.
- `admin-exams.spec.ts` – tests for exam and marks flows.
- `student-dashboard.spec.ts` – tests for the student-facing dashboard.

You can also add more page objects under `tests/pages/` for each screen.

When writing a new test, follow this simple pattern:

1. Log in (via fixture or by writing steps).
2. Navigate to the page you care about.
3. Click the button or fill the form.
4. Check that what you expect happened (URL changed, text appears, no errors in console).

---

## 9. GitHub Actions (CI)

The workflow file `.github/workflows/e2e-playwright.yml` lets GitHub run the tests whenever you push code or open a pull request.

To make this work safely:

1. Go to your GitHub repository settings → **Secrets and variables** → **Actions**.
2. Add these secrets:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `E2E_ADMIN_EMAIL`
   - `E2E_ADMIN_PASSWORD`

These should match your Supabase project and a test admin user.

**Success looks like:**
- On GitHub, under the **Actions** tab, you see a workflow called "E2E tests" that passes.

**Failure looks like:**
- The workflow fails because of missing secrets or failing tests.
- Fix by adding secrets correctly or fixing the broken behavior in the app.

---

## 10. Safety and data

Important:
- These tests act like a real admin. They can create real data (students, exams, etc.).
- Ideally, you should point tests at a **test Supabase project or branch**, not your real production data.

For now, the guide assumes you are careful and understand that running tests can change data.

---

## 11. How this helps you over time

This setup will not make the app perfect or bug-free. But it will:
- Re-run the same key actions after every change.
- Catch obvious breakages early (like a broken dashboard route or login page).
- Give you confidence before deploying.

As you grow the test suite, more flows will be protected.

---

## 12. If something breaks badly

If after adding tests something feels wrong:

- Your site does not start → run `git status` to see recent changes.
- If a new file seems to cause trouble, you can temporarily remove it or reset it.
- Tests failing do **not** break the app itself; they only report problems.

If you are stuck, steps to debug:

1. Run `npm run dev` and open the app manually.
2. See if the same problem happens without Playwright.
3. If yes, fix the app code first.
4. If no, the test may be wrong (e.g., wrong selector).

---

## 13. Next steps (simple checklist)

1. Check out the `playwright-setup` branch locally.
2. Run `npm install`.
3. Set `E2E_ADMIN_EMAIL` and `E2E_ADMIN_PASSWORD` in `.env.local`.
4. Run `npm run dev`.
5. Run `npx playwright test`.
6. Fix any obvious errors the tests show.
7. When happy, merge the branch into `main`.

That is all you need to get started. You can always extend tests later, one small step at a time.
