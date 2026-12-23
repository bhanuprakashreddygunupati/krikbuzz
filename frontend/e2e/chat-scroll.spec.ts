import { expect, test } from '@playwright/test';
import { signedInAs } from './helpers';

test.describe('the chats sit on the floor of their pane', () => {
  test('the fans list ends at the newest, whatever it holds', async ({ page, request, context }) => {
    await signedInAs(request, context, 'FloorFan');
    await page.goto('/matches/demo/fans');
    const list = page.locator('ol[aria-label="Messages"]');
    await expect(list).toBeVisible();

    // Whether the chat holds nothing, a few messages or a hundred, the newest must sit at the bottom of the pane.
    await expect(async () => {
      const state = await list.evaluate((ol) => {
        const last = ol.lastElementChild;
        const scrollable = ol.scrollHeight - ol.clientHeight > 1;
        return {
          scrollable,
          atBottom: ol.scrollHeight - ol.scrollTop - ol.clientHeight <= 2,
          floorGap: last ? ol.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom : 0,
        };
      });
      expect(state.scrollable ? state.atBottom : Math.abs(state.floorGap) < 24).toBeTruthy();
    }).toPass();

    // Sending a message takes the list down to it.
    const composer = page.getByRole('textbox', { name: 'Your message' });
    await composer.fill('following the game from the floor of the pane');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByText('following the game from the floor of the pane')).toBeVisible();
    await expect(async () => {
      const atBottom = await list.evaluate((ol) => ol.scrollHeight - ol.scrollTop - ol.clientHeight <= 2);
      expect(atBottom).toBeTruthy();
    }).toPass();
  });

  test('the ask conversation sits on the floor and follows the answers', async ({ page, request, context }) => {
    await signedInAs(request, context, 'FloorAsker');
    await page.goto('/matches/demo/ask');
    const conversation = page.locator('div[aria-label="Conversation"]');
    await expect(conversation).toBeVisible();

    // With nothing asked yet, the waiting intro sits down at the floor like a chat app, not floating at the top.
    await expect(async () => {
      const floorGap = await conversation.evaluate((el) => {
        const first = el.firstElementChild;
        return first ? el.getBoundingClientRect().bottom - first.getBoundingClientRect().bottom : 0;
      });
      expect(floorGap).toBeLessThan(40);
    }).toPass();

    // The answer arrives and the conversation stays at the newest.
    await page.getByRole('button', { name: 'What is the score?' }).click();
    await expect(page.getByRole('button', { name: 'Read the answer aloud' })).toBeVisible({ timeout: 30_000 });
    await expect(async () => {
      const atBottom = await conversation.evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight <= 2);
      expect(atBottom).toBeTruthy();
    }).toPass();
  });
});
