import { expect, Page, Locator } from '@playwright/test';

export class StudentShellPage {
  readonly page: Page;
  readonly attendanceLink: Locator;
  readonly feesLink: Locator;
  readonly examsLink: Locator;

  constructor(page: Page) {
    this.page = page;
    this.attendanceLink = page.getByRole('link', { name: /attendance/i });
    this.feesLink = page.getByRole('link', { name: /fees/i });
    this.examsLink = page.getByRole('link', { name: /exams/i });
  }

  async ensureLoaded() {
    await expect(this.page).toHaveURL(/\/dashboard\/student/);
  }

  async gotoAttendance() {
    await this.attendanceLink.first().dispatchEvent('click');
    await expect(this.page).toHaveURL(/\/dashboard\/student\/attendance/);
  }

  async gotoFees() {
    await this.feesLink.first().dispatchEvent('click');
    await expect(this.page).toHaveURL(/\/dashboard\/student\/fees/);
  }
}