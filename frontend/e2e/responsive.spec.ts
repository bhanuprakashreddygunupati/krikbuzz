import { expect, test } from '@playwright/test';

const WIDTHS = [320, 360, 390, 768, 1024, 1440];
const PAGES = ['/', '/matches/demo', '/matches/demo/scorecard', '/matches/demo/ask'];

test.describe('the site fits every screen', () => {
  test('nothing scrolls sideways at any width', async ({ page }) => {
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      for (const path of PAGES) {
        await page.goto(path);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${path} at ${width}px must fit`).toBeLessThanOrEqual(0);
      }
    }
  });

  test('the scoreboard and tabs stay on screen sideways', async ({ page }) => {
    await page.setViewportSize({ width: 740, height: 360 });
    await page.goto('/matches/demo');

    await expect(page.getByRole('region', { name: 'Score' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Match' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Who are you cheering for' })).toBeVisible();
  });

  test('controls are big enough for thumbs', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/matches/demo');

    const quick = page.getByRole('navigation', { name: 'Quick access' });
    await expect(quick).toBeVisible();
    for (const item of await quick.getByRole('link').all()) {
      const box = await item.boundingBox();
      expect(box ? box.height : 0, 'bottom-nav buttons are at least 40px tall').toBeGreaterThanOrEqual(40);
    }

    const cheer = page.getByRole('group', { name: 'Who are you cheering for' }).getByRole('button').first();
    const cheerBox = await cheer.boundingBox();
    expect(cheerBox ? cheerBox.height : 0, 'cheer chips are at least 36px tall').toBeGreaterThanOrEqual(36);

    await page.goto('/matches/demo/ask');
    const input = page.getByRole('textbox', { name: 'Your question' });
    const font = await input.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(font, 'text fields stay 16px so phones do not zoom in').toBeGreaterThanOrEqual(16);
  });
});
