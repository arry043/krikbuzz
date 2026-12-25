/* global self, caches */
const SW_VERSION = "v1";
const SHELL_CACHE = `krikbuzz-shell-${SW_VERSION}`;
const ASSETS_CACHE = `krikbuzz-assets-${SW_VERSION}`;

const PRECACHE_URLS = [
  "/offline",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

const PUBLIC_NAV_PREFIXES = ["/offline", "/matches"];

function isPublicNavigationPath(pathname) {
  if (pathname === "/") return true;
  if (
    pathname.startsWith("/profile") ||
    pathname.startsWith("/settings") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/signup")
  ) {
    return false;
  }
  return PUBLIC_NAV_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function isVersionedStaticAsset(pathname) {
  return (
    pathname.startsWith("/_next/static/") ||
    pathname.startsWith("/icons/") ||
    pathname.endsWith(".woff2") ||
    pathname.endsWith(".woff")
  );
}

function sanitizeSameOriginUrl(candidate) {
  if (typeof candidate !== "string" || !candidate.startsWith("/") || candidate.startsWith("//")) {
    return "/matches/demo";
  }
  return candidate;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .catch(() => undefined),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter(
            (key) => key.startsWith("krikbuzz-") && key !== SHELL_CACHE && key !== ASSETS_CACHE,
          )
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
  if (event.data && event.data.type === "GET_VERSION" && event.ports?.[0]) {
    event.ports[0].postMessage({ version: SW_VERSION, shellCache: SHELL_CACHE });
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/ws") || url.pathname.startsWith("/api/")) return;

  // Never serve cached HTML for React Server Component payloads
  if (request.headers.get("RSC") === "1" || url.searchParams.has("_rsc")) {
    return;
  }

  if (isVersionedStaticAsset(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            void caches.open(ASSETS_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      }),
    );
    return;
  }

  if (request.mode === "navigate" && isPublicNavigationPath(url.pathname)) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && response.headers.get("content-type")?.includes("text/html")) {
            const copy = response.clone();
            void caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          const offlineShell = await caches.match("/offline");
          if (offlineShell) return offlineShell;
          return new Response(
            "<!doctype html><html><head><title>Offline — Krikbuzz Live</title></head><body><h1>Offline</h1><p>No saved page is available yet. Reconnect to load Krikbuzz Live.</p></body></html>",
            { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
          );
        }),
    );
  }
});

self.addEventListener("push", (event) => {
  event.waitUntil(
    (async () => {
      if (!event.data) return;
      let payload;
      try {
        payload = event.data.json();
      } catch {
        return;
      }

      if (!payload || payload.schemaVersion !== 1 || payload.type !== "wicket") {
        return;
      }

      const title =
        typeof payload.title === "string" && payload.title.trim()
          ? payload.title.trim()
          : "WICKET!";
      const body =
        typeof payload.body === "string" && payload.body.trim()
          ? payload.body.trim()
          : "A wicket has fallen in the live match.";
      const url = sanitizeSameOriginUrl(payload.url);
      const tag = `wicket:${String(payload.eventId ?? `${payload.matchId ?? "demo"}:${payload.ballSeq ?? "0"}`)}`;

      await self.registration.showNotification(title, {
        body,
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
        tag,
        renotify: false,
        data: {
          url,
          matchId: payload.matchId ?? "demo",
          cycleId: payload.cycleId ?? null,
          ballSeq: payload.ballSeq ?? null,
          eventId: payload.eventId ?? null,
        },
      });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const rawUrl = event.notification?.data?.url;
  const targetUrl = sanitizeSameOriginUrl(rawUrl);

  event.waitUntil(
    (async () => {
      const allClients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const client of allClients) {
        if ("focus" in client) {
          await client.focus();
          if ("navigate" in client && typeof client.navigate === "function") {
            await client.navigate(targetUrl).catch(() => undefined);
          }
          return;
        }
      }
      if (self.clients.openWindow) {
        await self.clients.openWindow(targetUrl);
      }
    })(),
  );
});
