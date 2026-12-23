/* Sagely service worker
 * - App shell + static assets cached so saved drafts (in localStorage) open offline.
 * - Navigations: network-first, falling back to the cached page, then /offline.
 *   Only pages with no personal data in their HTML are cached (see CACHEABLE).
 * - /_next/static: cache-first (content-hashed, immutable).
 * - API routes are never cached.
 * - push / notificationclick handlers are ready for scheduled-post reminders.
 */
const VERSION = "sagely-v2";
const SHELL = ["/app", "/app/create", "/app/library", "/app/calendar", "/offline", "/icons/icon-192.png"];

/** App shells render from localStorage in the browser. Profiles, chats and admin pages are never cached. */
const CACHEABLE = /^\/(app(\/(create|library(\/[^/]+)?|calendar|brand-dna|performance|settings))?|offline|privacy|terms)?\/?$/;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((c) => Promise.allSettled(SHELL.map((u) => c.add(u))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
            return res;
          }),
      ),
    );
    return;
  }

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && !res.redirected && CACHEABLE.test(url.pathname)) {
            const copy = res.clone();
            // One entry per page: query strings can hold pasted links or tokens.
            caches.open(VERSION).then((c) => c.put(url.pathname, copy));
          }
          return res;
        })
        .catch(async () => (await caches.match(url.pathname)) || (await caches.match("/offline")) || Response.error()),
    );
  }
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "Sagely", {
      body: data.body || "You have a post planned.",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      data: { url: data.url || "/app/calendar" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "/app";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if ("focus" in w) {
          w.navigate(target);
          return w.focus();
        }
      }
      return self.clients.openWindow(target);
    }),
  );
});
