import { test } from '../fixtures/auth-fixtures';
import { StudentShellPage } from '../pages/dashboard/StudentShellPage';

test.describe('Student smoke', () => {
  test('can open attendance and fees without errors', async ({ studentPage }) => {
    const shell = new StudentShellPage(studentPage);
    
    // 1. Verify dashboard loaded
    await shell.ensureLoaded();

    // 2. Navigate to Attendance
    await shell.gotoAttendance();

    // 3. Navigate to Fees
    await shell.gotoFees();
  });
});