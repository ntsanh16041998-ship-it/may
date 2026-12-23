"use strict";
// Giữ toàn bộ ứng dụng trong máy để mở được khi không có mạng. __BAN__ và __TEP__ do dong_goi_pwa.py điền.
const KHO = "may-eecb0919c542", TEP = ["./", "ung_dung.js", "phan_tich.js", "kho.js", "nhac.js", "hop.js", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(KHO).then((c) => c.addAll(TEP.map((t) => new Request(t, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith("may-") && x !== KHO).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
// Đến giờ nhắc: máy chủ chỉ đánh thức, nội dung đọc từ dữ liệu trong máy.
self.window = self;
importScripts("phan_tich.js", "kho.js", "hop.js");
self.addEventListener("push", (e) => e.waitUntil((async () => {
  // Lấy việc mới từ máy tính trước, quá 8 giây thì thôi để kịp hiện lời nhắc.
  let ds = [], moi = []; try { moi = (await Promise.race([May.nhanHop?.(), new Promise((o) => setTimeout(o, 8000))])) ?? []; } catch {}
  try { ds = await May.denGio(); } catch {}
  if (moi.length && !ds.some((d) => d.id === "sang" || d.id === "tong-ket")) ds.push({ id: "moi", ten: `${moi.length} việc mới từ ${[...new Set(moi.map((v) => v.nguon))].join(", ")}`, chu: moi.slice(0, 5).map((v) => v.tieu_de).join("; ") + ". Mở Mây để xác nhận." });
  if (!ds.length) ds = [{ id: "chung", ten: "Mây", chu: "Mở Mây để xem việc của anh" }]; // iPhone bắt buộc mỗi lần đánh thức phải hiện thông báo
  await Promise.all(ds.map((d) => self.registration.showNotification(d.ten, { body: d.chu, tag: d.id, icon: "icon-192.png", lang: "vi" })));
})()));
self.addEventListener("notificationclick", (e) => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: "window" }).then((c) => (c[0] ? c[0].focus() : self.clients.openWindow("./")))); });
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(KHO).then(async (c) => (await c.match(e.request.mode === "navigate" ? "./" : e.request, { ignoreSearch: true })) ?? fetch(e.request)));
});
