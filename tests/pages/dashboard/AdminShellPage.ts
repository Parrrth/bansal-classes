import { Page, Locator, expect } from '@playwright/test';

export class AdminShellPage {
  constructor(private page: Page) {}

  navAttendance(): Locator {
    return this.page.getByTestId('nav-admin-attendance');
  }

  navExams(): Locator {
    return this.page.getByTestId('nav-admin-exams');
  }

  async ensureLoaded() {
    await expect(this.page).toHaveURL(/\/dashboard\/admin/);
  }

  async gotoAttendance() {
    await this.navAttendance().click();
    await expect(this.page).toHaveURL(/\/dashboard\/admin\/attendance/);
  }

  async gotoExams() {
    await this.navExams().click();
    await expect(this.page).toHaveURL(/\/dashboard\/admin\/exams/);
  }
}
