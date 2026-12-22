"use strict";
// Giữ toàn bộ ứng dụng trong máy để mở được khi không có mạng. __BAN__ và __TEP__ do dong_goi_pwa.py điền.
const KHO = "may-2fde5b68eb01", TEP = ["./", "ung_dung.js", "phan_tich.js", "kho.js", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(KHO).then((c) => c.addAll(TEP.map((t) => new Request(t, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith("may-") && x !== KHO).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(KHO).then(async (c) => (await c.match(e.request.mode === "navigate" ? "./" : e.request, { ignoreSearch: true })) ?? fetch(e.request)));
});
