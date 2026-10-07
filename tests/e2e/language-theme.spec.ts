import { expect, test, type Page } from '@playwright/test';

/** The calculator's result cards (the tips card below them is a separate list). */
const results = (page: Page) =>
  page.getByRole('list', { name: /go to bed at one|set your alarm|hãy đi ngủ|đặt báo thức/i }).getByRole('listitem');

test.describe('switch language and theme', () => {
  test('language switch keeps you on the same page', async ({ page }) => {
    await page.goto('/en/learn');
    await page.getByRole('radiogroup', { name: 'Language' }).getByRole('radio', { name: 'vi' }).click();
    await expect(page).toHaveURL(/\/vi\/learn$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tìm hiểu');

    // Vietnamese defaults to 24h times.
    await page.goto('/vi');
    await expect(results(page).nth(0)).toContainText('21:45');
  });

  test('theme switch applies immediately and survives a reload without flashing', async ({ page }) => {
    await page.goto('/en');
    const html = page.locator('html');
    await page.getByRole('radiogroup', { name: 'Theme' }).getByRole('radio', { name: 'Dark' }).click();
    await expect(html).toHaveAttribute('data-theme', 'dark');

    // The inline script sets the theme before paint on the next load.
    await page.reload();
    await expect(html).toHaveAttribute('data-theme', 'dark');

    await page.getByRole('radiogroup', { name: 'Theme' }).getByRole('radio', { name: 'Light' }).click();
    await expect(html).toHaveAttribute('data-theme', 'light');
  });
});
