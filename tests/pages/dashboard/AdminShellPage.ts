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
    // force: true bypasses the mobile viewport check for hidden sidebars
    await this.attendanceLink.click({ force: true });
    await expect(this.page).toHaveURL(/\/admin\/attendance/);
  }

  async gotoExams() {
    // force: true bypasses the mobile viewport check for hidden sidebars
    await this.examsLink.click({ force: true });
    await expect(this.page).toHaveURL(/\/admin\/exams/);
  }
}