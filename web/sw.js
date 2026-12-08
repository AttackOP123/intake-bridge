/**
 * Versioned Service Worker for Intake Bridge offline safety checks.
 * Uses cache-first for static assets/domain/data and network-only for /api/*.
 * @module web/sw
 */

const CACHE_VERSION = "intake-bridge-__BUILD_HASH__";
const STATIC_ASSETS = [
  "/",
  "/index.html",
  "/offline.html",
  "/manifest.webmanifest",
  "/__TOKENS_CSS_ASSET__",
  "/__MAIN_CSS_ASSET__",
  "/__PRINT_CSS_ASSET__",
  "/js/app.js",
  "/js/check-runner.js",
  "/js/dom-utils.js",
  "/js/render-sections.js",
  "/js/render.js",
  "/js/report-presenter.js",
  "/js/ui-shell.js",
  "/js/quick-mode-ui.js",
  "/js/reassess.js",
  "/js/voice.js",
  "/js/photos.js",
  "/js/location.js",
  "/js/share-ui.js",
  "/js/highlights.js",
  "/js/checklist-ui.js",
  "/js/cpr-helper.js",
  "/js/stepper.js",
  "/js/theme-init.js",
  "/domain/app-store.js",
  "/domain/checklist-state.js",
  "/domain/config.js",
  "/domain/cpr-scheduler.js",
  "/domain/errors.js",
  "/domain/evidence-spans.js",
  "/domain/guidance.js",
  "/domain/i18n.js",
  "/domain/quick-mode.js",
  "/domain/reassess.js",
  "/domain/report.js",
  "/domain/rules-data.js",
  "/domain/rules.js",
  "/domain/share.js",
  "/domain/stepper.js",
  "/domain/theme-pref.js",
  "/domain/timer.js",
  "/domain/types.js",
  "/domain/verifier-evidence.js",
  "/domain/verifier.js",
  "/data/guidance.json",
  "/data/i18n.json",
  "/icons/icon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
].map((item) => item.replace("/./", "/"));

self.addEventListener("install", (event) => {
  const swEvent = /** @type {any} */ (event);
  swEvent.waitUntil(caches.open(CACHE_VERSION).then((cache) => cache.addAll(STATIC_ASSETS)));
});

self.addEventListener("message", (event) => {
  const msgEvent = /** @type {any} */ (event);
  if (msgEvent.data?.type === "SKIP_WAITING") {
    const sw = /** @type {any} */ (self);
    void sw.skipWaiting();
  }
});

self.addEventListener("activate", (event) => {
  const swEvent = /** @type {any} */ (event);
  swEvent.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key)))
      )
      .then(() => {
        const sw = /** @type {any} */ (self);
        return sw.clients.claim();
      })
  );
});

self.addEventListener("fetch", (event) => {
  const fetchEvent = /** @type {any} */ (event);
  const req = fetchEvent.request;
  if (req.method !== "GET") {
    return;
  }
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) {
    return;
  }
  if (req.mode === "navigate" || url.pathname === "/" || url.pathname === "/index.html") {
    fetchEvent.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          void caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy));
          return res;
        })
        .catch(() =>
          caches
            .match(req)
            .then((hit) => hit ?? caches.match("/offline.html"))
            .then((page) => page ?? Response.error())
        )
    );
    return;
  }
  fetchEvent.respondWith(
    caches.match(req).then((cached) => cached ?? fetch(req).catch(() => Response.error()))
  );
});
