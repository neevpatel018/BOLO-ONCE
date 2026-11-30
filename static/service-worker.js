"use strict";

const CACHE_NAME = "bolo-once-shell-v9";
const VERSION = "20261130-gujarati-v061";
const SHELL = [
  "/",
  `/static/index.html?v=${VERSION}`,
  `/static/styles.css?v=${VERSION}`,
  `/static/extractor.js?v=${VERSION}`,
  `/static/app.js?v=${VERSION}`,
  `/static/asr-worker.js?v=${VERSION}`,
  "/static/capture-worklet.js",
  `/static/features.js?v=${VERSION}`,
  `/static/gujarati-ui.js?v=${VERSION}`,
  "/static/manifest.json?v=20261130-gujarati-v061",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith("bolo-once-shell-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Prefer the newest application shell on navigation, and fall back to cache offline.
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request, { cache: "no-cache" });
        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put("/", response.clone());
        }
        return response;
      } catch (_error) {
        return (await caches.match("/")) || Response.error();
      }
    })());
    return;
  }

  // The shell is versioned. Cache-first keeps the app usable offline after installation.
  if (url.pathname.startsWith("/static/")) {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      } catch (_error) {
        return Response.error();
      }
    })());
  }
});
