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
