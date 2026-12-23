import { DurableObject } from "cloudflare:workers";

// Máy chủ nhắc giờ của Mây. Mỗi điện thoại có một ngăn riêng, mở bằng mã ngẫu nhiên do điện thoại tự tạo.
// Chỉ giữ giờ cần nhắc và địa chỉ nhận thông báo. Tin đẩy không kèm nội dung: app tự đọc dữ liệu trong máy để hiện lời nhắc.

const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const TOI_DA = 64, XA_NHAT = 40 * 864e5;

// Khóa ký thông báo: tự tạo một lần ngay trên máy chủ, phần bí mật không bao giờ ra ngoài.
export class Khoa extends DurableObject {
  async lay() {
    return this.ctx.blockConcurrencyWhile(async () => {
      let k = await this.ctx.storage.get("khoa");
      if (!k) {
        const c = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
        k = { rieng: await crypto.subtle.exportKey("jwk", c.privateKey), chung: b64(await crypto.subtle.exportKey("raw", c.publicKey)) };
        await this.ctx.storage.put("khoa", k);
      }
      return k;
    });
  }
  async chung() { return (await this.lay()).chung; }
  async ky(noi, trang) {
    const k = await this.lay(), r = await crypto.subtle.importKey("jwk", k.rieng, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
    const ma = (o) => b64(new TextEncoder().encode(JSON.stringify(o)));
    const than = ma({ typ: "JWT", alg: "ES256" }) + "." + ma({ aud: noi, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: trang });
    return `vapid t=${than}.${b64(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, r, new TextEncoder().encode(than)))}, k=${k.chung}`;
  }
}

export class HenGio extends DurableObject {
  async dat(noi, gio) {
    await this.ctx.storage.put({ noi, gio });
    if (gio.length) await this.ctx.storage.setAlarm(gio[0]); else await this.ctx.storage.deleteAlarm();
    return gio.length;
  }
  async xoa() { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); }
  async gui() {
    const noi = await this.ctx.storage.get("noi");
    if (!noi) return 0;
    const khoa = this.env.KHOA.get(this.env.KHOA.idFromName("chung"));
    const r = await fetch(noi, { method: "POST", redirect: "manual", headers: { TTL: "3600", Urgency: "high", Authorization: await khoa.ky(new URL(noi).origin, this.env.TRANG + "/may/") } });
    await r.body?.cancel();
    return r.status;
  }
  async alarm(o) {
    const gio = (await this.ctx.storage.get("gio")) ?? [], nay = Date.now() + 1000, con = gio.filter((t) => t > nay);
    if (con.length < gio.length) {
      const m = await this.gui();
      if (m === 404 || m === 410) return this.xoa(); // điện thoại đã tắt thông báo hoặc gỡ app
      if ((m === 429 || m >= 500) && (o?.retryCount ?? 0) < 5) throw new Error("Dịch vụ thông báo báo " + m); // Cloudflare tự thử lại
    }
    // Đọc lại, vì điện thoại có thể vừa gửi lịch mới trong lúc chờ.
    const moi = ((await this.ctx.storage.get("gio")) ?? []).filter((t) => t > nay);
    await this.ctx.storage.put("gio", moi);
    if (moi.length) await this.ctx.storage.setAlarm(moi[0]);
  }
}

// Hộp chuyển việc từ máy tính của anh sang iPhone. Chỉ giữ một gói đã mã hóa, máy chủ không có chìa khóa; quá 14 ngày không có gói mới thì xóa.
export class HopThu extends DurableObject {
  async gui(goi) { await this.ctx.storage.put("goi", goi); await this.ctx.storage.setAlarm(Date.now() + 14 * 864e5); return (await this.ctx.storage.get("may")) ?? null; }
  async lay(may) { if (may) await this.ctx.storage.put("may", may); return (await this.ctx.storage.get("goi")) ?? null; }
  async xoa() { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); }
  async alarm() { await this.ctx.storage.delete("goi"); }
}

// Chuyển tiếng nói đã mã hóa từ iPhone sang máy tính và chữ đã mã hóa về lại. Chỉ nằm trong bộ nhớ tạm, không ghi xuống đĩa; lấy xong hoặc quá 2 phút thì bỏ.
export class ChuyenTieng extends DurableObject {
  am = new Map(); chu = new Map(); may = 0;
  don() { const cu = Date.now() - 12e4; for (const m of [this.am, this.chu]) for (const [k, v] of m) if (v.luc < cu) m.delete(k); }
  guiAm(ma, goi) { this.don(); if (this.am.size >= 3) return false; this.am.set(ma, { goi, luc: Date.now() }); return true; }
  layAm() { this.don(); this.may = Date.now(); const [k] = this.am.keys(); if (!k) return null; const { goi } = this.am.get(k); this.am.delete(k); return { ma: k, goi }; }
  guiChu(ma, goi) { this.don(); this.chu.set(ma, { goi, luc: Date.now() }); }
  layChu(ma) { this.don(); const v = this.chu.get(ma); this.chu.delete(ma); return { goi: v?.goi ?? null, may: this.may ? Date.now() - this.may : null }; }
}

async function hop(d, chu, env, tra) {
  let o; try { if (chu.length > (d === "/hop/gui-am" ? 1500000 : 150000)) throw 0; o = JSON.parse(chu); } catch { return tra({ loi: "Dữ liệu sai" }, 400); }
  // THE_BAM là mã băm của thẻ, đặt lúc cài máy chủ, nên chỉ hai máy có mã ghép mới dùng được hộp này.
  const b = /^[0-9a-f]{64}$/.test(o?.the) && [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(o.the)))].map((x) => x.toString(16).padStart(2, "0")).join("");
  if (!env.THE_BAM || !b || b !== env.THE_BAM) return tra({ loi: "Không được phép" }, 403);
  const ve = d.endsWith("-ve"), h = env.HOP.get(env.HOP.idFromName(ve ? b + ":ve" : b)); // "-ve": lịch sử công việc đi từ iPhone về máy tính
  if (["/hop/gui-am", "/hop/lay-am", "/hop/gui-chu", "/hop/lay-chu"].includes(d)) {
    const t = env.TIENG.get(env.TIENG.idFromName(b)), dai = d === "/hop/gui-am" ? 1400000 : 40000;
    if (d === "/hop/lay-am") return tra({ am: await t.layAm() });
    if (!/^[0-9a-f]{32}$/.test(o.ma)) return tra({ loi: "Mã sai" }, 400);
    if (d === "/hop/lay-chu") return tra(await t.layChu(o.ma));
    if (typeof o.goi !== "string" || o.goi.length < 40 || o.goi.length > dai || !/^[A-Za-z0-9+/]+={0,2}$/.test(o.goi)) return tra({ loi: "Dữ liệu sai" }, 400);
    if (d === "/hop/gui-chu") { await t.guiChu(o.ma, o.goi); return tra({ ok: true }); }
    return (await t.guiAm(o.ma, o.goi)) ? tra({ ok: true }) : tra({ loi: "Máy tính đang bận, anh thử lại sau ít giây" }, 429);
  }
  if (d === "/hop/lay-ve") return tra({ goi: await h.lay() });
  if (d === "/hop/xoa") { await h.xoa(); await env.HOP.get(env.HOP.idFromName(b + ":ve")).xoa(); return tra({ ok: true }); }
  if (d === "/hop/lay") return o.ma === undefined || /^[0-9a-f]{64}$/.test(o.ma) ? tra({ goi: await h.lay(o.ma) }) : tra({ loi: "Mã sai" }, 400);
  if (typeof o.goi !== "string" || !/^[A-Za-z0-9+/]{40,140000}={0,2}$/.test(o.goi)) return tra({ loi: "Dữ liệu sai" }, 400);
  const may = await h.gui(o.goi);
  return tra({ ok: true, bao: o.bao === true && may ? await env.MAY.get(env.MAY.idFromName(may)).gui() : 0 });
}

function noiHopLe(s, env) {
  let u; try { u = new URL(s); } catch { return false; }
  if (env.NOI_THU && u.origin === env.NOI_THU) return true; // chỉ đặt khi chạy thử
  return s.length < 1000 && u.protocol === "https:" && u.port === "" && u.hostname.endsWith(".push.apple.com");
}

export default {
  async fetch(q, env) {
    const dau = { "Access-Control-Allow-Origin": env.TRANG, "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Max-Age": "86400", "Cache-Control": "no-store", Vary: "Origin" };
    const tra = (o, status = 200) => Response.json(o, { status, headers: dau });
    if (q.method === "OPTIONS") return new Response(null, { status: 204, headers: dau });
    const d = new URL(q.url).pathname;
    if (q.method === "GET" && d === "/khoa") return tra({ khoa: await env.KHOA.get(env.KHOA.idFromName("chung")).chung() });
    if (q.method === "POST" && ["/hop/gui", "/hop/lay-ve", "/hop/lay-am", "/hop/gui-chu"].includes(d)) return hop(d, await q.text(), env, tra); // máy tính gọi, không phải trang web nên không có Origin
    if (q.method === "POST" && ["/hop/lay", "/hop/xoa", "/hop/gui-ve", "/hop/gui-am", "/hop/lay-chu"].includes(d)) return q.headers.get("Origin") === env.TRANG ? hop(d, await q.text(), env, tra) : tra({ loi: "Không được phép" }, 403);
    if (q.method !== "POST" || !["/dat", "/xoa", "/thu"].includes(d)) return tra({ loi: "Không có" }, 404);
    if (q.headers.get("Origin") !== env.TRANG) return tra({ loi: "Không được phép" }, 403);
    const chu = await q.text(); let o;
    try { if (chu.length > 6000) throw 0; o = JSON.parse(chu); } catch { return tra({ loi: "Dữ liệu sai" }, 400); }
    if (!/^[0-9a-f]{64}$/.test(o?.ma)) return tra({ loi: "Mã sai" }, 400);
    const ngan = env.MAY.get(env.MAY.idFromName(o.ma));
    if (d === "/xoa") { await ngan.xoa(); return tra({ ok: true }); }
    if (d === "/thu") return tra({ ma: await ngan.gui() });
    const nay = Date.now();
    if (typeof o.noi !== "string" || !noiHopLe(o.noi, env) || !Array.isArray(o.gio) || o.gio.length > TOI_DA || !o.gio.every((t) => Number.isInteger(t) && t < nay + XA_NHAT)) return tra({ loi: "Dữ liệu sai" }, 400);
    return tra({ so: await ngan.dat(o.noi, [...new Set(o.gio.filter((t) => t > nay))].sort((a, b) => a - b)) });
  },
};
