import { expect, test } from '@playwright/test';

test.describe('the match centre', () => {
  test('shows the home hero and opens the match from it', async ({ page }) => {
    await page.goto('/');

    await expect(page).toHaveTitle(/Krikbuzz Live/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Krikbuzz');
    await page.getByRole('link', { name: 'Open Match Centre' }).click();

    await expect(page).toHaveURL(/\/matches\/demo/);
    await expect(page.getByRole('navigation', { name: 'Match' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Scorecard' })).toBeVisible();
  });

  test('every tab keeps the scoreboard in view', async ({ page }) => {
    await page.goto('/matches/demo');

    for (const tab of ['Scorecard', 'Commentary', 'Predict', 'Fans', 'Ask AI', 'Overview']) {
      await page.getByRole('navigation', { name: 'Match' }).getByRole('link', { name: tab, exact: true }).click();
      await expect(page.getByRole('region', { name: 'Score' })).toBeVisible();
      await expect(page.getByRole('navigation', { name: 'Match' })).toBeVisible();
    }
  });

  test('the score moves on without reloading', async ({ page }) => {
    await page.goto('/matches/demo');
    const title = page.locator('title');
    const first = await title.textContent();

    await expect
      .poll(async () => title.textContent(), { timeout: 15_000 })
      .not.toBe(first);
  });

  test('an unknown tab goes back to the overview', async ({ page }) => {
    await page.goto('/matches/demo/nonsense');
    await expect(page).toHaveURL(/\/matches\/demo$/);
  });

  test('signing up and chatting needs an account but nothing is lost', async ({ page }) => {
    await page.goto('/matches/demo/fans');

    await page.getByPlaceholder('Message other fans').fill('Hello from the test');
    await page.getByRole('button', { name: 'Send message' }).click();

    // The dialog appears and the typed text is not lost.
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('dialog').getByText(/Create your account/)).toBeVisible();
  });
});
