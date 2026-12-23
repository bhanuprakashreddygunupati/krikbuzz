import { expect, test, type APIRequestContext, type BrowserContext } from '@playwright/test';

const ADMIN = { email: 'admin@krikbuzz.live', password: 'admin-pass-1' };

async function adminToken(request: APIRequestContext): Promise<string> {
  const login = await request.post('/api/auth/login', { data: ADMIN });
  expect(login.ok()).toBeTruthy();
  return (await login.json()).token as string;
}

/** Signs up a fresh fan over the API, verifies both channels and puts them in the app's storage before the first page loads. */
async function signedInAs(
  request: APIRequestContext,
  context: BrowserContext,
  name: string,
  mobile: { dialCode: string; mobile: string; country: string } = { dialCode: '+91', mobile: '9876543210', country: 'IN' },
): Promise<void> {
  const email = `${name.toLowerCase().replace(/\W+/g, '-')}-${Date.now()}@test.local`;
  const signup = await request.post('/api/auth/signup', {
    data: { name, email, password: 'long enough', ...mobile },
  });
  expect(signup.ok()).toBeTruthy();
  const pending = await signup.json();
  const verify = await request.post('/api/auth/verify', {
    data: { email, emailCode: pending.delivery.emailCode, mobileCode: pending.delivery.mobileCode },
  });
  expect(verify.ok()).toBeTruthy();
  const session = await verify.json();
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
  test('a big six sends the ball into the crowd and lands its number', async ({ page, request }) => {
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
      const curtain = page.getByTestId('event-curtain');
      await expect(curtain).toBeVisible({ timeout: 2500 });
      // The number arrives after the stadium scene, and it is the number itself, not a word.
      await expect(curtain.getByTestId('boundary-number')).toHaveText('6', { timeout: 2500 });
      await expect(curtain.getByText('into the crowd')).toBeVisible();
    }).toPass({ timeout: 30_000 });
  });

  test('a four races to the rope and lands its number', async ({ page, request }) => {
    const token = await adminToken(request);
    await page.goto('/matches/demo');
    await expect(page.getByRole('banner').getByRole('status')).not.toContainText(
      /Connecting|Catching up|Reconnecting|Offline/,
    );

    await expect(async () => {
      const bowled = await request.post('/api/matches/demo/simulate', {
        headers: { Authorization: `Bearer ${token}` },
        data: { outcome: 'FOUR' },
      });
      expect(bowled.ok()).toBeTruthy();
      const curtain = page.getByTestId('event-curtain');
      await expect(curtain).toBeVisible({ timeout: 2500 });
      await expect(curtain.getByTestId('boundary-number')).toHaveText('4', { timeout: 2500 });
      await expect(curtain.getByText('races to the rope')).toBeVisible();
    }).toPass({ timeout: 30_000 });
  });

  test('a lost review shows the umpire with the decision standing below', async ({ page, request }) => {
    const token = await adminToken(request);
    await page.goto('/matches/demo');
    await expect(page.getByRole('banner').getByRole('status')).not.toContainText(
      /Connecting|Catching up|Reconnecting|Offline/,
    );

    await expect(async () => {
      const bowled = await request.post('/api/matches/demo/simulate', {
        headers: { Authorization: `Bearer ${token}` },
        data: { outcome: 'REVIEW_LOST' },
      });
      expect(bowled.ok()).toBeTruthy();
      const curtain = page.getByTestId('event-curtain');
      await expect(curtain).toBeVisible({ timeout: 2500 });
      await expect(curtain.getByTestId('review-word')).toHaveText('Review lost');
      await expect(curtain.getByText('the decision stands')).toBeVisible();
    }).toPass({ timeout: 30_000 });
  });

  test('a won review shows the umpire with the decision overturned below', async ({ page, request }) => {
    const token = await adminToken(request);
    await page.goto('/matches/demo');
    await expect(page.getByRole('banner').getByRole('status')).not.toContainText(
      /Connecting|Catching up|Reconnecting|Offline/,
    );

    await expect(async () => {
      const bowled = await request.post('/api/matches/demo/simulate', {
        headers: { Authorization: `Bearer ${token}` },
        data: { outcome: 'REVIEW_WON' },
      });
      expect(bowled.ok()).toBeTruthy();
      const curtain = page.getByTestId('event-curtain');
      await expect(curtain).toBeVisible({ timeout: 2500 });
      await expect(curtain.getByTestId('review-word')).toHaveText('Review won');
      await expect(curtain.getByText('the decision is overturned')).toBeVisible();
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

test.describe('sounds, sign-up and who you cheer for', () => {
  test('a new fan verifies email and mobile before getting in', async ({ page }) => {
    await page.goto('/matches/demo/fans');
    await page.getByPlaceholder('Message other fans').fill('Hello from the test');
    await page.getByRole('button', { name: 'Send message' }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText(/Create your account/)).toBeVisible();
    const email = `fan-${Date.now()}@test.local`;
    await dialog.getByLabel('Name').fill('Test Fan');
    await dialog.getByLabel('Email').fill(email);
    await dialog.getByLabel('Password').fill('long enough');
    await dialog.getByLabel('Mobile number', { exact: true }).fill('98765 43210');

    await dialog.getByRole('button', { name: 'Create account' }).click();

    await expect(dialog.getByText(/Check your messages/)).toBeVisible();
    const codes = await dialog.getByTestId('demo-delivery').locator('span.tabular-nums').allTextContents();
    expect(codes).toHaveLength(2);
    await dialog.getByLabel('Code from your email').fill(codes[0]!);
    await dialog.getByLabel('Code from your mobile').fill(codes[1]!);
    await dialog.getByRole('button', { name: 'Verify and continue' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
  });

  test('a fan far from home picks their country when the match is not theirs', async ({ page, request, context }) => {
    await signedInAs(request, context, 'Far Fan', { dialCode: '+1', mobile: '2025550123', country: 'US' });
    await page.goto('/matches/demo');

    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText(/Who are you supporting today/)).toBeVisible();
    await dialog.getByRole('button', { name: 'Australia' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: 'AUS' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('the match sounds can be muted', async ({ page }) => {
    await page.goto('/');

    const toggle = page.getByRole('button', { name: 'Turn match sounds off' });
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await toggle.click();
    await expect(page.getByRole('button', { name: 'Turn match sounds on' })).toHaveAttribute('aria-pressed', 'false');
  });
});
