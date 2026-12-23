"""Thử máy chủ nhắc giờ chạy bằng wrangler dev ở cổng 8787, với dịch vụ thông báo giả ở cổng 9000."""
import base64, http.server, json, threading, time, urllib.error, urllib.request
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec, utils

G, T = "http://127.0.0.1:8787", "https://ntsanh16041998-ship-it.github.io"
nhan, ma_tra, dat = [], {}, [0, 0]
b = lambda s: base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


class P(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        than = self.rfile.read(int(self.headers.get("Content-Length") or 0)); nhan.append((self.path, time.time(), dict(self.headers), than))
        ds = ma_tra.get(self.path, []); self.send_response(ds.pop(0) if ds else 201); self.send_header("Content-Length", "0"); self.end_headers()
    def log_message(self, *a): pass


threading.Thread(target=http.server.ThreadingHTTPServer(("127.0.0.1", 9000), P).serve_forever, daemon=True).start()


def goi(d, o=None, nguon=T):
    q = urllib.request.Request(G + d, None if o is None else json.dumps(o).encode(), {"Content-Type": "application/json", "Origin": nguon})
    try:
        with urllib.request.urlopen(q, timeout=20) as r: return r.status, json.load(r)
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b"{}")


def kiem(ten, dk, them=""):
    dat[0] += bool(dk); dat[1] += 1; print("ĐẠT " if dk else "HỎNG", ten, "" if dk else them, flush=True)


for _ in range(60):
    try: goi("/khoa"); break
    except Exception: time.sleep(1)
nay = lambda s: int((time.time() + s) * 1000)
m = lambda c: c * 64
den = lambda p: [x for x in nhan if x[0] == p]
_, k = goi("/khoa"); kiem("khóa công khai đúng dạng và không đổi", len(b(k["khoa"])) == 65 and goi("/khoa")[1] == k, k)
kiem("trang lạ bị từ chối", goi("/dat", {"ma": m("a"), "noi": "http://127.0.0.1:9000/a", "gio": []}, "https://la.example")[0] == 403)
for ten, noi in (("địa chỉ lạ", "https://la.example/x"), ("giả tên Apple", "https://push.apple.com.la.example/x"), ("không mã hóa", "http://web.push.apple.com/x")):
    kiem("từ chối nơi nhận: " + ten, goi("/dat", {"ma": m("a"), "noi": noi, "gio": []})[0] == 400)
kiem("nhận địa chỉ của Apple", goi("/dat", {"ma": m("f"), "noi": "https://web.push.apple.com/abc", "gio": [nay(9e5)]})[1] == {"so": 1})
kiem("mã sai, quá nhiều giờ, giờ quá xa bị từ chối", [goi("/dat", {"ma": x, "noi": "http://127.0.0.1:9000/a", "gio": g})[0] for x, g in (("a", []), (m("a"), [nay(i + 50) for i in range(65)]), (m("a"), [nay(50 * 86400)]))] == [400] * 3)
t = time.time(); kiem("đặt 2 giờ, bỏ giờ đã qua", goi("/dat", {"ma": m("a"), "noi": "http://127.0.0.1:9000/a", "gio": [nay(9), nay(4), nay(-50)]})[1] == {"so": 2})
ma_tra["/b"] = [500]; goi("/dat", {"ma": m("b"), "noi": "http://127.0.0.1:9000/b", "gio": [nay(4)]})
ma_tra["/c"] = [410]; goi("/dat", {"ma": m("c"), "noi": "http://127.0.0.1:9000/c", "gio": [nay(4), nay(8)]})
goi("/dat", {"ma": m("d"), "noi": "http://127.0.0.1:9000/d", "gio": [nay(4)]}); goi("/xoa", {"ma": m("d")})
time.sleep(18)
a = den("/a"); kiem("gửi đúng 2 lần, lệch dưới 2 giây", len(a) == 2 and abs(a[0][1] - t - 4) < 2 and abs(a[1][1] - t - 9) < 2, [x[1] - t for x in a])
kiem("tin đẩy không có nội dung", a and all(x[3] == b"" for x in a))
h = {x.lower(): y for x, y in a[0][2].items()}; tk, kk = h["authorization"].removeprefix("vapid t=").split(", k="); d, c, s = tk.split(".")
try:
    s = b(s); ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), b(kk)).verify(utils.encode_dss_signature(int.from_bytes(s[:32], "big"), int.from_bytes(s[32:], "big")), f"{d}.{c}".encode(), ec.ECDSA(hashes.SHA256())); ky = True
except Exception as e: ky = repr(e)
c = json.loads(b(c)); kiem("chữ ký đúng, hạn dưới 24 giờ", ky is True and kk == k["khoa"] and c["aud"] == "http://127.0.0.1:9000" and 0 < c["exp"] - time.time() < 86400 and h["ttl"] == "3600", (ky, c))
kiem("dịch vụ lỗi thì gửi lại", len(den("/b")) == 2, len(den("/b")))
kiem("máy đã gỡ app thì thôi gửi", len(den("/c")) == 1, len(den("/c")))
kiem("tắt nhắc thì không gửi", not den("/d"))
kiem("gửi thử", goi("/thu", {"ma": m("a")})[1] == {"ma": 201} and goi("/thu", {"ma": m("d")})[1] == {"ma": 0})
the, g1, g2 = "e" * 64, base64.b64encode(b"x" * 60).decode(), base64.b64encode(b"y" * 90000).decode()
kiem("hộp: thẻ sai bị từ chối", goi("/hop/gui", {"the": m("0"), "goi": g1}, "")[0] == 403 and goi("/hop/lay", {"the": m("0")})[0] == 403)
kiem("hộp: trang lạ không lấy được", goi("/hop/lay", {"the": the}, "https://la.example")[0] == 403)
kiem("hộp: trống lúc đầu", goi("/hop/lay", {"the": the})[1] == {"goi": None})
kiem("hộp: chưa ghép điện thoại thì không đánh thức", goi("/hop/gui", {"the": the, "goi": g1, "bao": True}, "")[1] == {"ok": True, "bao": 0})
goi("/dat", {"ma": m("9"), "noi": "http://127.0.0.1:9000/h", "gio": []})
kiem("hộp: lấy đúng gói đã gửi", goi("/hop/lay", {"the": the, "ma": m("9")})[1] == {"goi": g1})
kiem("hộp: gói lớn, có việc mới thì đánh thức điện thoại", goi("/hop/gui", {"the": the, "goi": g2, "bao": True}, "")[1] == {"ok": True, "bao": 201} and len(den("/h")) == 1 and den("/h")[0][3] == b"" and goi("/hop/lay", {"the": the})[1] == {"goi": g2})
kiem("hộp: không có việc mới thì không đánh thức", goi("/hop/gui", {"the": the, "goi": g1, "bao": False}, "")[1]["bao"] == 0 and len(den("/h")) == 1)
kiem("hộp: gói sai dạng bị từ chối", [goi("/hop/gui", {"the": the, "goi": x}, "")[0] for x in ("<script>", "", 5, "A" * 149000)] == [400] * 4)
kiem("chiều về: iPhone gửi, máy tính lấy, không lẫn với chiều đi", goi("/hop/gui-ve", {"the": the, "goi": g2})[1] == {"ok": True, "bao": 0} and goi("/hop/lay-ve", {"the": the}, "")[1] == {"goi": g2} and goi("/hop/lay", {"the": the})[1] == {"goi": g1})
kiem("chiều về: thẻ sai, trang lạ bị từ chối", goi("/hop/gui-ve", {"the": the, "goi": g1}, "https://la.example")[0] == 403 and goi("/hop/gui-ve", {"the": m("0"), "goi": g1})[0] == 403 and goi("/hop/lay-ve", {"the": m("0")}, "")[0] == 403)
kiem("hộp: xóa thì hết", goi("/hop/xoa", {"the": the})[0] == 200 and goi("/hop/lay", {"the": the})[1] == {"goi": None} and goi("/hop/lay-ve", {"the": the}, "")[1] == {"goi": None})
print(f"{dat[0]}/{dat[1]} đạt"); raise SystemExit(dat[0] != dat[1])
