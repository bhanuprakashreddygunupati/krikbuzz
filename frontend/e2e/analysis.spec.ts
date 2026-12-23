import { expect, test } from '@playwright/test';

test.describe('match analysis', () => {
  test('the pie chart opens the detailed score', async ({ page }) => {
    await page.goto('/matches/demo');
    const pie = page.getByRole('button', { name: /Where the runs came from/ });
    await expect(pie).toBeVisible();
    await pie.click();
    await expect(page).toHaveURL(/\/matches\/demo\/scorecard$/);
    await expect(page.getByRole('heading', { name: 'Partnerships' })).toBeVisible();
  });

  test('batting and bowling graphs set the 2nd innings against the 1st over by over', async ({ page }) => {
    await page.goto('/matches/demo');
    await expect(page.getByRole('heading', { name: 'Match analysis' })).toBeVisible();
    const batting = page.getByRole('img', { name: /Batting comparison, every over of the 2nd innings against the 1st/ });
    const bowling = page.getByRole('img', { name: /Bowling comparison, every over of the 2nd innings against the 1st/ });
    await expect(batting).toBeVisible();
    await expect(bowling).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Batting, over by over' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Bowling, over by over' })).toBeVisible();
  });

  test('the analysis fits a phone without scrolling sideways', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto('/matches/demo');
    await expect(page.getByRole('heading', { name: 'Match analysis' })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, 'the analysis must not widen the page at 320px').toBeLessThanOrEqual(0);
  });
});
