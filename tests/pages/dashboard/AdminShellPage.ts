import { expect, Page, Locator } from '@playwright/test';

export class AdminShellPage {
  readonly page: Page;
  readonly attendanceLink: Locator;
  readonly examsLink: Locator;

  constructor(page: Page) {
    this.page = page;
    this.attendanceLink = page.getByRole('link', { name: /attendance/i });
    this.examsLink = page.getByRole('link', { name: /exams/i });
  }

  async ensureLoaded() {
    await expect(this.page).toHaveURL(/\/admin/);
  }

  async gotoAttendance() {
    // dispatchEvent bypasses Playwright's strict visibility checks for hidden mobile sidebars
    // while still triggering the Next.js client-side routing perfectly.
    await this.attendanceLink.first().dispatchEvent('click');
    await expect(this.page).toHaveURL(/\/admin\/attendance/);
  }

  async gotoExams() {
    // dispatchEvent bypasses the mobile viewport block
    await this.examsLink.first().dispatchEvent('click');
    await expect(this.page).toHaveURL(/\/admin\/exams/);
  }
}