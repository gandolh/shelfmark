/// <reference lib="webworker" />
import { ExpirationPlugin } from "workbox-expiration";
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
  type PrecacheEntry,
} from "workbox-precaching";
import { NavigationRoute, registerRoute } from "workbox-routing";
import { CacheFirst } from "workbox-strategies";
import { appBase } from "./base";
import { OCR_CACHE, isOcrPath } from "./ocr/paths";
import { COVER_CACHE, isApiPath, isCoverPath } from "./pwa/routes";

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: (string | PrecacheEntry)[] };

const BASE = appBase();

self.addEventListener("message", (event) => {
  if ((event.data as { type?: unknown } | null)?.type === "SKIP_WAITING") void self.skipWaiting();
});

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();

registerRoute(
  new NavigationRoute(createHandlerBoundToURL(`${BASE}index.html`), {
    denylist: [/^\/shelfmark-api(\/|$)/],
  }),
);

registerRoute(
  ({ url, request }) => request.method === "GET" && isApiPath(url.pathname) && isCoverPath(url.pathname),
  new CacheFirst({
    cacheName: COVER_CACHE.name,
    plugins: [
      new ExpirationPlugin({
        maxEntries: COVER_CACHE.maxEntries,
        maxAgeSeconds: COVER_CACHE.maxAgeSeconds,
        purgeOnQuotaError: true,
      }),
    ],
  }),
);

registerRoute(
  ({ url, request }) =>
    request.method === "GET" && url.origin === self.location.origin && isOcrPath(url.pathname, BASE),
  new CacheFirst({
    cacheName: OCR_CACHE.name,
    plugins: [new ExpirationPlugin({ maxEntries: OCR_CACHE.maxEntries, purgeOnQuotaError: true })],
  }),
);
