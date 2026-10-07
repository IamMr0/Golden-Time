// These flows need Postgres running with migrations applied (npm run db:up && npm run db:migrate).
import { expect, test, type Page } from '@playwright/test';

async function register(page: Page) {
  const email = `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@goldentime.local`;
  await page.goto('/en/register');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('correct-horse-battery');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/en\/log$/);
  return email;
}

/** Picks a time in the TimePicker for the given label (24h/12h aware for 'en' = 12h). */
async function setTime(page: Page, label: string, hour12: number, minute: number, ampm: 'AM' | 'PM') {
  const group = page.getByRole('group', { name: label }).first();
  await group.getByLabel(`${label}: hour`).selectOption(String(hour12));
  await group.getByLabel(`${label}: minute`).selectOption(String(minute));
  await group.getByLabel(`${label}: AM/PM`).selectOption(ampm.toLowerCase());
}

test.describe('sleep log', () => {
  test('register, then add a log', async ({ page }) => {
    await register(page);
    await expect(page.getByRole('heading', { name: 'Last night' })).toBeVisible();

    await setTime(page, 'Bed time', 11, 0, 'PM');
    await setTime(page, 'Wake time', 6, 45, 'AM');
    // 23:00 → 06:45 = 7 h 30 min asleep after 15 min, exactly 5 cycles
    await expect(page.getByText('7 h 30 min')).toBeVisible();
    await expect(page.getByText('Clean wake').first()).toBeVisible();

    await page.getByRole('radio', { name: /4: Good/ }).click();
    await page.getByRole('button', { name: /Coffee/ }).click();
    await page.getByRole('button', { name: 'Save entry' }).click();

    const row = page.getByRole('listitem').filter({ hasText: '11:00' }).first();
    await expect(row).toContainText('5.0');
    await expect(row).toContainText('Coffee');
  });

  test('edit and delete a log', async ({ page }) => {
    await register(page);
    await setTime(page, 'Bed time', 11, 30, 'PM');
    await setTime(page, 'Wake time', 6, 0, 'AM');
    await page.getByRole('button', { name: 'Save entry' }).click();

    await page.getByRole('link', { name: /11:30/ }).first().click();
    await expect(page.getByRole('heading', { name: 'Edit entry' })).toBeVisible();
    await setTime(page, 'Wake time', 7, 0, 'AM');
    await page.getByLabel('Notes').fill('Edited by e2e');
    await page.getByRole('button', { name: 'Save entry' }).click();
    await expect(page).toHaveURL(/\/en\/log$/);
    await expect(page.getByRole('link', { name: /7:00/ }).first()).toBeVisible();

    await page.getByRole('button', { name: /^Delete:/ }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByText('No nights logged yet')).toBeVisible();
  });
});
