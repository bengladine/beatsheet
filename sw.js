// Service worker for the installed app (and the site): network first, so a published change is seen at once; what
// was fetched is kept, so the app still opens and plays without a connection. Only this site's own files are kept:
// sign-in, the library and other services are left to the network.
/* global self, caches, fetch, Response, URL */
const CACHE = 'drumsheet-v1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() =>
        caches
          .match(req)
          // a page opened offline with other ?query (a shared groove): the app's own page
          .then(
            (hit) =>
              hit ||
              (req.mode === 'navigate' ? caches.match('./', { ignoreSearch: true }) : undefined)
          )
          .then((hit) => hit || Response.error())
      )
  );
});
