import { test, expect } from '../../fixtures/auth-fixtures';
import { AdminShellPage } from '../../pages/dashboard/AdminShellPage';

test.describe('Admin smoke', () => {
  test('can open attendance and exams without errors', async ({ adminPage }) => {
    const shell = new AdminShellPage(adminPage);
    await shell.ensureLoaded();

    const modules = [
      shell.gotoAttendance.bind(shell),
      shell.gotoExams.bind(shell),
    ];

    for (const goto of modules) {
      const errors: Error[] = [];
      adminPage.on('pageerror', (e) => errors.push(e));
      adminPage.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(new Error(msg.text()));
      });

      await goto();

      expect(errors, 'no runtime errors in module').toHaveLength(0);
    }
  });
});
