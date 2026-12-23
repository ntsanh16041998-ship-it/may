"use strict";
// Giữ toàn bộ ứng dụng trong máy để mở được khi không có mạng. __BAN__ và __TEP__ do dong_goi_pwa.py điền.
const KHO = "may-50a5e98eaf16", TEP = ["./", "ung_dung.js", "phan_tich.js", "kho.js", "nhac.js", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(KHO).then((c) => c.addAll(TEP.map((t) => new Request(t, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith("may-") && x !== KHO).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
// Đến giờ nhắc: máy chủ chỉ đánh thức, nội dung đọc từ dữ liệu trong máy.
self.window = self;
importScripts("phan_tich.js", "kho.js");
self.addEventListener("push", (e) => e.waitUntil((async () => {
  let ds = []; try { ds = await May.denGio(); } catch {}
  if (!ds.length) ds = [{ id: "chung", ten: "Mây", chu: "Mở Mây để xem việc của anh" }]; // iPhone bắt buộc mỗi lần đánh thức phải hiện thông báo
  await Promise.all(ds.map((d) => self.registration.showNotification(d.ten, { body: d.chu, tag: d.id, icon: "icon-192.png", lang: "vi" })));
})()));
self.addEventListener("notificationclick", (e) => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: "window" }).then((c) => (c[0] ? c[0].focus() : self.clients.openWindow("./")))); });
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(KHO).then(async (c) => (await c.match(e.request.mode === "navigate" ? "./" : e.request, { ignoreSearch: true })) ?? fetch(e.request)));
});
