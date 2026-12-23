// Krikbuzz Live: the app shell and the scorecard keep working when the network does not.
const CACHE = 'krikbuzz-shell-v1';
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/ball.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') {
    return;
  }
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  // Pages: try the network, fall back to the shell so the app opens offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('/index.html').then((page) => page || Response.error())),
    );
    return;
  }

  // Hashed assets never change: straight from the cache once seen.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then(
        (found) =>
          found ||
          fetch(request).then((response) => {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {}));
            return response;
          }),
      ),
    );
    return;
  }

  // The scorecard of the match being watched: fresh when the network answers, last known otherwise.
  if (/^\/api\/matches\/[^/]+$/.test(url.pathname) || /^\/api\/matches\/[^/]+\/(summaries|leaderboard)$/.test(url.pathname)) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {}));
          return response;
        })
        .catch(() => caches.match(request).then((found) => found || Response.error())),
    );
  }
});

// A push from the server: show it whatever the app is doing.
self.addEventListener('push', (event) => {
  let alert = { title: 'Krikbuzz Live', body: 'Something happened in the match.', data: {} };
  try {
    alert = { ...alert, ...event.data.json() };
  } catch {
    /* a plain-text push still deserves to be seen */
    if (event.data) {
      alert.body = event.data.text();
    }
  }
  event.waitUntil(
    self.registration.showNotification(alert.title, {
      body: alert.body,
      tag: alert.tag || 'krikbuzz',
      data: alert.data || {},
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const path = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      for (const window of windows) {
        if ('focus' in window) {
          window.navigate(path);
          return window.focus();
        }
      }
      return self.clients.openWindow(path);
    }),
  );
});
