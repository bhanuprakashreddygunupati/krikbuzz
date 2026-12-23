import { expect, test, type APIRequestContext, type BrowserContext } from '@playwright/test';

const ADMIN = { email: 'admin@krikbuzz.live', password: 'admin-pass-1' };

async function adminToken(request: APIRequestContext): Promise<string> {
  const login = await request.post('/api/auth/login', { data: ADMIN });
  expect(login.ok()).toBeTruthy();
  return (await login.json()).token as string;
}

/** Signs up a fresh fan over the API and puts them in the app's storage before the first page loads. */
async function signedInAs(request: APIRequestContext, context: BrowserContext, name: string): Promise<void> {
  const signup = await request.post('/api/auth/signup', {
    data: { name, email: `${name.toLowerCase()}-${Date.now()}@test.local`, password: 'long enough' },
  });
  expect(signup.ok()).toBeTruthy();
  const session = await signup.json();
  await context.addInitScript(
    ([key, value]: [string, string]) => localStorage.setItem(key, value),
    ['krikbuzz.session', JSON.stringify(session)] as [string, string],
  );
}

/** The browser listens once, hears one sentence, and hands it over. Both spellings, so the app's pick is always ours. */
const FAKE_EARS = `
  const FakeEars = class {
    start() {
      setTimeout(() => {
        this.onresult({ results: [{ 0: { transcript: 'What is the score?' } }] });
        this.onend();
      }, 20);
    }
    stop() {}
  };
  window.SpeechRecognition = FakeEars;
  window.webkitSpeechRecognition = FakeEars;
`;

test.describe('the animation theme and the bonus features', () => {
  test('a big six lights the screen up', async ({ page, request }) => {
    const token = await adminToken(request);
    await page.goto('/matches/demo');
    await expect(page.getByRole('navigation', { name: 'Match' })).toBeVisible();
    // The badge drops its "connecting" wording once the socket is live — whatever the demo match is up to.
    await expect(page.getByRole('banner').getByRole('status')).not.toContainText(
      /Connecting|Catching up|Reconnecting|Offline/,
    );

    // The demo bowls on its own every couple of seconds, so keep sending a six until one lands as a live ball.
    await expect(async () => {
      const bowled = await request.post('/api/matches/demo/simulate', {
        headers: { Authorization: `Bearer ${token}` },
        data: { outcome: 'SIX' },
      });
      expect(bowled.ok()).toBeTruthy();
      await expect(page.getByText('SIX!', { exact: true })).toBeVisible({ timeout: 2500 });
    }).toPass({ timeout: 30_000 });
  });

  test('the fan picks a side and the moods follow it', async ({ page }) => {
    await page.goto('/matches/demo');
    const cheering = page.getByRole('group', { name: 'Who are you cheering for' });
    await expect(cheering).toBeVisible();

    const side = cheering.getByRole('button').first();
    await side.click();
    await expect(side).toHaveAttribute('aria-pressed', 'true');
  });

  test('Ask the Match listens to your voice', async ({ page, request, context }) => {
    await signedInAs(request, context, 'VoiceFan');
    await context.addInitScript(FAKE_EARS);
    await page.goto('/matches/demo/ask');

    await page.getByRole('button', { name: 'Ask with your voice' }).click();

    await expect(page.getByText('What is the score?').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Read the answer aloud' })).toBeVisible({ timeout: 30_000 });
  });

  test('the scorecard still works without a network', async ({ page, context }) => {
    await page.goto('/matches/demo');
    await page.waitForFunction(() => navigator.serviceWorker?.ready.then(() => true));
    await page.reload();
    await expect(page.getByRole('navigation', { name: 'Match' })).toBeVisible();

    await context.setOffline(true);
    await page.reload();

    await expect(page.getByRole('navigation', { name: 'Match' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Scorecard' })).toBeVisible();
    await context.setOffline(false);
  });

  test('wicket alerts can be turned on', async ({ page, request, context }) => {
    await context.grantPermissions(['notifications']);
    await signedInAs(request, context, 'AlertFan');
    await page.goto('/matches/demo');

    const bell = page.getByRole('button', { name: 'Wicket alerts' });
    await bell.click();

    await expect(page.getByRole('button', { name: 'Alerts on' })).toHaveAttribute('aria-pressed', 'true');
  });
});
