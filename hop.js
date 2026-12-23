"use strict";
// Nhận việc mà máy tính gửi sang (Zalo, Outlook, Teams). Máy chủ chỉ giữ bản mã; giải mã tại đây bằng mã ghép anh nhập một lần.
// Cùng cách tạo khóa với 04_may_core/gui_iphone.py.
(() => {
  const CHU = "https://may-nhac.ntsanh16041998.workers.dev", KY = "0123456789ABCDEFGHJKMNPQRSTVWXYZ", ma8 = (s) => new TextEncoder().encode(s);
  if (!CHU.startsWith("http") || !window.May) return;
  const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
  async function khoaTuMa(ma) {
    const s = ma.toUpperCase().replace(/[\s-]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1"), sai = () => new Error("Mã ghép chưa đúng. Anh xem lại từng nhóm 4 ký tự trên máy tính.");
    if (s.length !== 28 || [...s].some((c) => !KY.includes(c))) throw sai();
    let n = 0n; for (const c of s) n = (n << 5n) | BigInt(KY.indexOf(c));
    const b = Uint8Array.from((n >> 12n).toString(16).padStart(32, "0").match(/../g), (x) => parseInt(x, 16)), h = new Uint8Array(await crypto.subtle.digest("SHA-256", b));
    if (((h[0] << 4) | (h[1] >> 4)) !== Number(n & 4095n)) throw sai();
    return b;
  }
  const rieng = async (k, ten) => crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", k, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), ma8(ten));
  async function goi(d, o) {
    let r; try { r = await fetch(CHU + d, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(o) }); } catch { throw new Error("Chưa kết nối được máy chủ. Anh kiểm tra mạng rồi thử lại."); }
    const k = await r.json().catch(() => ({})); if (!r.ok) throw new Error(r.status === 403 ? "Mã ghép không khớp với máy tính" : k.loi || "Máy chủ đang lỗi"); return k;
  }
  async function nhan(ma, may) {
    const k = await khoaTuMa(ma), { goi: g } = await goi("/hop/lay", { the: hex(await rieng(k, "may-the")), ...(may && { ma: may }) });
    if (!g) return { luc: null, viec: [] };
    const b = Uint8Array.from(atob(g), (c) => c.charCodeAt(0)), kh = await crypto.subtle.importKey("raw", await rieng(k, "may-khoa"), "AES-GCM", false, ["decrypt"]);
    try { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12), additionalData: ma8("may-1") }, kh, b.slice(12)))); } catch { throw new Error("Không giải mã được việc từ máy tính"); }
  }
  // Mã ghép để riêng, không nằm trong tệp sao lưu.
  let dang;
  const nhanHop = () => (dang ??= (async () => {
    const c = await May.ngan("hop"); if (!c?.ma) return null;
    const moi = await May.goi("nhan-hop", await nhan(c.ma, c.may)); await May.ngan("hop", { ...c, luc: Date.now() }); return moi;
  })().finally(() => { dang = undefined; }));
  Object.assign(May, {
    nhanHop, hop: async () => { const c = await May.ngan("hop"); return c?.ma ? { luc: c.luc } : null; },
    ghepHop: async (ma) => { const may = localStorage.getItem("nhac:ma") || undefined, o = await nhan(ma, may); await May.ngan("hop", { ma, may, luc: Date.now() }); return May.goi("nhan-hop", o); },
    // Bật nhắc sau khi ghép thì báo lại mã của điện thoại, để máy chủ biết đánh thức máy nào.
    noiNhac: async () => { const c = await May.ngan("hop"), may = localStorage.getItem("nhac:ma"); if (c?.ma && may && c.may !== may) { await May.ngan("hop", { ...c, may }); await nhanHop(); } },
    ngatHop: async () => { const c = await May.ngan("hop"); if (c?.ma) await goi("/hop/xoa", { the: hex(await rieng(await khoaTuMa(c.ma), "may-the")) }); await May.ngan("hop", {}); },
  });
})();
