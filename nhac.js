"use strict";
// Nhắc khi Mây đang đóng, cho bản cài từ Safari. Chỉ gửi giờ cần nhắc và địa chỉ nhận thông báo, không gửi nội dung.
// Cùng cách gọi với phần nhắc của app iPhone (cau.js), để giao diện dùng chung.
window.MayNhac = (() => {
  const CHU = "https://may-nhac.ntsanh16041998.workers.dev", L = localStorage, NGAY = 30;
  if (!CHU.startsWith("http") || !("PushManager" in window) || !("Notification" in window) || !("serviceWorker" in navigator)) return undefined;
  const ma = () => { let m = L.getItem("nhac:ma"); if (!m) L.setItem("nhac:ma", (m = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join(""))); return m; };
  async function goi(d, o) {
    let r; try { r = await fetch(CHU + d, o ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ma: ma(), ...o }) } : {}); } catch { throw new Error("Chưa kết nối được máy chủ nhắc giờ. Anh kiểm tra mạng rồi thử lại."); }
    const k = await r.json().catch(() => ({})); if (!r.ok) throw new Error(k.loi || "Máy chủ nhắc giờ đang lỗi"); return k;
  }
  const dk = async () => (await navigator.serviceWorker.ready).pushManager.getSubscription();
  // Nhắc hằng ngày được trải thành từng ngày cụ thể, từ 14 đến 30 ngày kể từ lần mở Mây gần nhất.
  function moc(ds, nay = new Date()) {
    const r = [], hang = [], gon = (a) => [...new Set(a)].filter((t) => t > +nay && t < +nay + 39 * 864e5).sort((a, b) => a - b);
    for (const d of ds) if (d.luc.length > 5) r.push(+new Date(d.luc)); else for (let i = 0; i < NGAY; i++) { const t = new Date(nay); t.setDate(t.getDate() + i); t.setHours(+d.luc.slice(0, 2), +d.luc.slice(3), 0, 0); hang.push(+t); }
    // Máy chủ giữ tối đa 64 giờ. Luôn dành 28 giờ cho hai lời báo hằng ngày (14 ngày), phần còn lại cho từng việc.
    const rieng = gon(r).slice(0, 36); return gon([...rieng, ...gon(hang).slice(0, 64 - rieng.length)]);
  }
  async function nhac(ds) {
    if (Notification.permission !== "granted") return 0;
    const s = await dk(); if (!s) return 0;
    const gio = moc(ds), dau = JSON.stringify([s.endpoint, gio]);
    if (L.getItem("nhac:da") !== dau) { L.setItem("nhac:cho", "1"); await goi("/dat", { noi: s.endpoint, gio }); L.setItem("nhac:da", dau); L.removeItem("nhac:cho"); }
    return gio.length;
  }
  async function trangThaiNhac() {
    const q = Notification.permission, co = q === "granted" && !!(await dk());
    return { quyen: q === "denied" ? "tat" : co ? "bat" : "chua_hoi", so: co ? JSON.parse(L.getItem("nhac:da") || "[0,[]]")[1].filter((t) => t > Date.now()).length : 0, cho: !!L.getItem("nhac:cho") };
  }
  async function xinNhac() {
    // Hỏi quyền trước mọi việc khác, vì iPhone chỉ cho hỏi ngay khi anh chạm nút.
    if ((await Notification.requestPermission()) !== "granted") return trangThaiNhac();
    const { khoa } = await goi("/khoa"), r = await navigator.serviceWorker.ready;
    const b = Uint8Array.from(atob(khoa.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
    const cu = await r.pushManager.getSubscription(); if (cu) await cu.unsubscribe();
    await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b });
    L.removeItem("nhac:da"); await May.datLaiNhac(true);
    return trangThaiNhac();
  }
  async function tatNhac() { await goi("/xoa", {}); await (await dk())?.unsubscribe(); L.removeItem("nhac:da"); L.removeItem("nhac:cho"); }
  return { nhac, trangThaiNhac, xinNhac, tatNhac, thu: () => goi("/thu", {}), moc };
})();
