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
  // Chiều về: lịch sử công việc anh lưu, mã hóa tại đây rồi gửi cho máy tính ghi vào Excel. Gửi lại đến khi máy tính báo đã ghi.
  async function guiSo(ma) {
    const so = await May.goi("so/cho"); if (!so.length) return 0;
    const k = await khoaTuMa(ma), iv = crypto.getRandomValues(new Uint8Array(12)), kh = await crypto.subtle.importKey("raw", await rieng(k, "may-khoa"), "AES-GCM", false, ["encrypt"]);
    let ds = so, b; do { b = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: ma8("may-ve-1") }, kh, ma8(JSON.stringify({ so: ds })))); if (b.length < 100000) break; ds = ds.slice(0, ds.length >> 1); iv.set(crypto.getRandomValues(new Uint8Array(12))); } while (ds.length);
    let c = ""; for (const x of [iv, b]) for (let i = 0; i < x.length; i += 8192) c += String.fromCharCode(...x.subarray(i, i + 8192));
    await goi("/hop/gui-ve", { the: hex(await rieng(k, "may-the")), goi: btoa(c) }); return ds.length;
  }
  // Đọc thành chữ bằng máy tính của anh: tiếng nói mã hóa tại đây, máy tính trả chữ cũng đã mã hóa. Mỗi lượt một mã, gắn vào bản mã để không lẫn lượt.
  const cho = (ms) => new Promise((o) => setTimeout(o, ms)), b64 = (...ds) => { let c = ""; for (const x of ds) for (let i = 0; i < x.length; i += 8192) c += String.fromCharCode(...x.subarray(i, i + 8192)); return btoa(c); };
  async function docTieng(blob, bo = () => false) {
    const c = await May.ngan("hop"), am = new Uint8Array(await blob.arrayBuffer()); if (!c?.ma) throw new Error("Chưa ghép với máy tính");
    if (am.length > 1000000) throw new Error("Đoạn ghi âm quá dài, anh nói ngắn hơn.");
    const k = await khoaTuMa(c.ma), the = hex(await rieng(k, "may-the")), ma = hex(crypto.getRandomValues(new Uint8Array(16))), iv = crypto.getRandomValues(new Uint8Array(12)), kh = await crypto.subtle.importKey("raw", await rieng(k, "may-khoa"), "AES-GCM", false, ["encrypt", "decrypt"]);
    await goi("/hop/gui-am", { the, ma, goi: b64(iv, new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: ma8("may-am-1:" + ma) }, kh, am))) });
    const dau = Date.now();
    while (Date.now() - dau < 45000 && !bo()) {
      await cho(600); const r = await goi("/hop/lay-chu", { the, ma });
      if (r.goi) {
        const b = Uint8Array.from(atob(r.goi), (x) => x.charCodeAt(0)), o = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12), additionalData: ma8("may-chu-1:" + ma) }, kh, b.slice(12))));
        if (o.loi) throw new Error(o.loi); return String(o.chu ?? "");
      }
      if (Date.now() - dau > 8000 && (r.may === null || r.may > 20000)) throw Object.assign(new Error("Máy tính của anh chưa mở Mây nên chưa đọc được."), { tat: true });
    }
    if (bo()) return ""; throw Object.assign(new Error("Máy tính đọc quá lâu."), { tat: true });
  }
  const nhanVe = async (o) => { if (Array.isArray(o.danh_muc)) await May.ngan("danh_muc", o.danh_muc.filter((x) => Array.isArray(x) && x.every((y) => typeof y === "string"))); if (Array.isArray(o.dong)) await May.ngan("dong_excel", o.dong.filter((x) => Array.isArray(x) && x.length === 5 && x.slice(0, 4).every((y) => typeof y === "string"))); return May.goi("nhan-hop", o); };
  // Hỏi AI chạy trên máy tính của anh: câu hỏi và dữ liệu liên quan mã hóa tại đây, đi cùng đường với tiếng nói (bốn chữ AAAA ở đầu để máy tính phân biệt).
  // Trả về null nếu chưa ghép hoặc anh đã tắt AI; máy tính tắt thì báo lỗi để app trả lời theo quy tắc.
  async function hoiAI(cau, truoc) {
    const c = await May.ngan("hop"); if (!c?.ma || (await May.ngan("ai"))?.tat) return null;
    const { chu: du_lieu } = await May.goi("ngu-canh", { cau, truoc: truoc.at(-1)?.hoi, dong: (await May.ngan("dong_excel")) ?? [] }), k = await khoaTuMa(c.ma), the = hex(await rieng(k, "may-the")), ma = hex(crypto.getRandomValues(new Uint8Array(16))), iv = crypto.getRandomValues(new Uint8Array(12)), kh = await crypto.subtle.importKey("raw", await rieng(k, "may-khoa"), "AES-GCM", false, ["encrypt", "decrypt"]);
    await goi("/hop/gui-am", { the, ma, goi: "AAAA" + b64(iv, new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: ma8("may-hoi-1:" + ma) }, kh, ma8(JSON.stringify({ cau, du_lieu, truoc }))))) });
    const dau = Date.now();
    while (Date.now() - dau < 100000) {
      await cho(800); const r = await goi("/hop/lay-chu", { the, ma });
      if (r.goi) {
        const b = Uint8Array.from(atob(r.goi), (x) => x.charCodeAt(0)), o = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12), additionalData: ma8("may-dap-1:" + ma) }, kh, b.slice(12))));
        if (o.loi) throw new Error(o.loi); return May.goi("doc-ai", { ...o, cau });
      }
      if (Date.now() - dau > 8000 && r.may === null) throw new Error("Máy tính chưa mở Mây");
      if (r.may > 130000) throw new Error("Máy tính chưa mở Mây");
    }
    throw new Error("AI trả lời quá lâu");
  }
  // Mã ghép để riêng, không nằm trong tệp sao lưu.
  let dang;
  const nhanHop = () => (dang ??= (async () => {
    const c = await May.ngan("hop"); if (!c?.ma) return null;
    const moi = await nhanVe(await nhan(c.ma, c.may)); await May.ngan("hop", { ...c, luc: Date.now() }); await guiSo(c.ma).catch(() => 0); return moi;
  })().finally(() => { dang = undefined; }));
  Object.assign(May, {
    nhanHop, docTieng, hoiAI, xet: async (chu) => May.goi("xet", { chu, dong: (await May.ngan("dong_excel")) ?? [] }), ai: async () => { const c = await May.ngan("hop"); return c?.ma ? { bat: !(await May.ngan("ai"))?.tat } : null; }, datAI: (bat) => May.ngan("ai", { tat: !bat }), hop: async () => { const c = await May.ngan("hop"); return c?.ma ? { luc: c.luc } : null; },
    ghepHop: async (ma) => { const may = localStorage.getItem("nhac:ma") || undefined, o = await nhan(ma, may); await May.ngan("hop", { ma, may, luc: Date.now() }); return nhanVe(o); },
    danhMuc: async () => (await May.ngan("hop"))?.ma ? (await May.ngan("danh_muc")) ?? [] : null,
    guiSo: async () => { const c = await May.ngan("hop"); return c?.ma ? guiSo(c.ma) : 0; },
    // Bật nhắc sau khi ghép thì báo lại mã của điện thoại, để máy chủ biết đánh thức máy nào.
    noiNhac: async () => { const c = await May.ngan("hop"), may = localStorage.getItem("nhac:ma"); if (c?.ma && may && c.may !== may) { await May.ngan("hop", { ...c, may }); await nhanHop(); } },
    ngatHop: async () => { const c = await May.ngan("hop"); if (c?.ma) await goi("/hop/xoa", { the: hex(await rieng(await khoaTuMa(c.ma), "may-the")) }); await May.ngan("hop", {}); },
  });
})();
