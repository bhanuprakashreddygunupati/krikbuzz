import { expect, type APIRequestContext, type BrowserContext } from '@playwright/test';

const ADMIN = { email: 'admin@krikbuzz.live', password: 'admin-pass-1' };

export async function adminToken(request: APIRequestContext): Promise<string> {
  const login = await request.post('/api/auth/login', { data: ADMIN });
  expect(login.ok()).toBeTruthy();
  return (await login.json()).token as string;
}

type MobileNumber = { dialCode: string; mobile: string; country: string };

/** Frozen, so one test cannot change the default that the next test receives. */
const DEFAULT_MOBILE: Readonly<MobileNumber> = Object.freeze({ dialCode: '+91', mobile: '9876543210', country: 'IN' });

/** Signs up a fresh fan over the API, verifies both channels and puts them in the app's storage before the first page loads. */
export async function signedInAs(
  request: APIRequestContext,
  context: BrowserContext,
  name: string,
  mobile: MobileNumber = DEFAULT_MOBILE,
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
