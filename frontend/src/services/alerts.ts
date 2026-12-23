/** Wicket alerts: a real push subscription where the browser supports one, a local notification otherwise. */

const STORED = 'krikbuzz.alerts';

export type AlertsState = 'off' | 'on';

export function alertsEnabled(): boolean {
  return localStorage.getItem(STORED) === 'on';
}

export function rememberAlerts(on: boolean): void {
  localStorage.setItem(STORED, on ? 'on' : 'off');
}

export function notificationsAvailable(): boolean {
  return typeof Notification !== 'undefined' && typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
}

/** Asks for permission and subscribes to push; the server encrypts alerts to this device. */
export async function enableAlerts(
  matchId: string,
  subscribe: (matchId: string, subscription: PushSubscriptionJSON) => Promise<unknown>,
): Promise<void> {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('The browser did not allow notifications');
  }
  const registration = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  const manager = registration.pushManager;
  if (manager) {
    try {
      const key = await vapidKey();
      const subscription = await manager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      await subscribe(matchId, subscription.toJSON());
    } catch {
      // A blocked push service must not cost the fan their alerts; local ones still work.
    }
  }
  rememberAlerts(true);
}

export async function disableAlerts(unsubscribe: (endpoint: string) => Promise<unknown>): Promise<void> {
  rememberAlerts(false);
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager?.getSubscription();
    if (subscription) {
      await unsubscribe(subscription.endpoint);
      await subscription.unsubscribe();
    }
  } catch {
    /* stopping alerts is best effort */
  }
}

/** Shows one alert through the service worker, so it behaves like a push even while the page is open. */
export async function showWicketAlert(matchId: string, body: string): Promise<void> {
  const payload = {
    title: 'WICKET!',
    body,
    tag: `wicket:${matchId}`,
    data: { url: `/matches/${matchId}` },
  };
  try {
    const registration = await navigator.serviceWorker.ready;
    await registration.showNotification(payload.title, payload);
  } catch {
    try {
      new Notification(payload.title, payload);
    } catch {
      /* without permission there is nothing to show */
    }
  }
}

async function vapidKey(): Promise<ArrayBuffer> {
  const response = await fetch('/api/push/vapid-public-key');
  const { key } = (await response.json()) as { key: string };
  const padded = key.replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4));
  return Uint8Array.from(raw, (char) => char.charCodeAt(0)).buffer;
}
