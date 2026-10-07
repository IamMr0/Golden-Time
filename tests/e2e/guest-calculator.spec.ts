import { expect, test, type Page } from '@playwright/test';

/** The calculator's result cards (the tips card below them is a separate list). */
const results = (page: Page) =>
  page.getByRole('list', { name: /go to bed at one|set your alarm|hãy đi ngủ|đặt báo thức/i }).getByRole('listitem');

test.describe('guest uses the calculator', () => {
  test('wake-up tab lists bedtimes for 6 → 1 cycles', async ({ page }) => {
    await page.goto('/en');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/when should you sleep/i);
    await expect(page.getByRole('tab', { name: 'Wake up at' })).toHaveAttribute('aria-selected', 'true');

    // Default: wake at 07:00, C = 90, L = 15 → 9:45 PM for 6 cycles, 11:15 PM for 5.
    const cards = results(page);
    await expect(cards).toHaveCount(6);
    await expect(cards.nth(0)).toContainText('6 cycles');
    await expect(cards.nth(0)).toContainText('9:45');
    await expect(cards.nth(0)).toContainText('Best');
    await expect(cards.nth(1)).toContainText('11:15');
    await expect(cards.nth(5)).toContainText('1 cycle');
    await expect(cards.nth(5)).toContainText('Nap');
  });

  test('go-to-bed tab lists wake-up times', async ({ page }) => {
    await page.goto('/en?tab=bed');
    await expect(page.getByRole('tab', { name: 'Go to bed at' })).toHaveAttribute('aria-selected', 'true');
    // Bed at 23:00 → 8:15 AM for 6 cycles, 6:45 AM for 5.
    const cards = results(page);
    await expect(cards.nth(0)).toContainText('8:15');
    await expect(cards.nth(1)).toContainText('6:45');
  });

  test('adjusting the cycle length updates results and is remembered', async ({ page, context }) => {
    await page.goto('/en');
    await page.getByText('Adjust').click();
    await page.getByRole('button', { name: 'Increase: Cycle length' }).click();
    await expect(page.getByText('C = 95 min')).toBeVisible();
    // 07:00 − 15 − 6·95 = 21:15
    await expect(results(page).nth(0)).toContainText('9:15');

    const cookies = await context.cookies();
    expect(cookies.find((c) => c.name === 'gt_guest')?.value).toBe('95.15');
    await page.reload();
    await expect(page.getByText('C = 95 min')).toBeVisible();
  });

  test('sleep now and late night show results from the current time', async ({ page }) => {
    await page.goto('/en');
    await page.getByRole('tab', { name: 'Sleep now' }).click();
    await expect(page).toHaveURL(/tab=now/);
    await expect(results(page)).toHaveCount(6);

    await page.getByRole('tab', { name: 'Late night' }).click();
    await expect(page.getByText(/set your alarm for|stay up/i).first()).toBeVisible();
  });

  test('learn page links into the matching calculator tab', async ({ page }) => {
    await page.goto('/en/learn/late-night-method');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/late-night method/i);
    await page.getByRole('link', { name: /try it in the calculator/i }).click();
    await expect(page.getByRole('tab', { name: 'Late night' })).toHaveAttribute('aria-selected', 'true');
  });

  test('a learn link opens its tab even after the calculator was visited on another tab', async ({ page }) => {
    await page.goto('/en');
    await page.getByRole('tab', { name: 'Sleep now' }).click();
    await page.getByRole('link', { name: 'Learn' }).click();
    await page.getByRole('link', { name: /late-night method/i }).click();
    await page.getByRole('link', { name: /try it in the calculator/i }).click();
    await expect(page.getByRole('tab', { name: 'Late night' })).toHaveAttribute('aria-selected', 'true');
  });

  test('protected pages send guests to login with a return URL', async ({ page }) => {
    await page.goto('/en/stats');
    await expect(page).toHaveURL(/\/en\/login\?next=%2Fstats/);
  });
});
