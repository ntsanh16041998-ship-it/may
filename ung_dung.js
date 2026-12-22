"use strict";
const $ = (id) => document.getElementById(id);
// Mọi nội dung chèn bằng textContent, không dùng innerHTML, vì tin nhắn là dữ liệu không tin cậy.
function h(the, thuoc, ...con) {
  const e = document.createElement(the);
  for (const [k, v] of Object.entries(thuoc || {})) {
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k in e && k !== "list") e[k] = v;
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  e.append(...con.flat(9).filter((x) => x !== null && x !== undefined && x !== false));
  return e;
}
const TAB = [["hom", "Hôm nay"], ["viec", "Công việc"], ["may", "Mây AI"], ["lich", "Lịch"], ["ca", "Cá nhân"]];
const LV = { cong_ty: "Công ty", du_an: "Dự án", gia_dinh: "Gia đình", ca_nhan: "Cá nhân", tai_chinh: "Tài chính", suc_khoe: "Sức khỏe", quan_he: "Quan hệ", hoc_tap: "Học tập", y_tuong: "Ý tưởng" };
const TT = { moi: "Mới tiếp nhận", cho_xac_nhan: "Chờ xác nhận", da_len_ke_hoach: "Đã lên kế hoạch", dang_lam: "Đang thực hiện", cho_nguoi_khac: "Chờ người khác", tam_hoan: "Tạm hoãn", hoan_thanh: "Hoàn thành", da_huy: "Đã hủy" };
const VT = { "": "Chưa rõ", sep: "Sếp", dong_nghiep: "Đồng nghiệp", gia_dinh: "Gia đình", khac: "Khác" };
const TIEN = { du_kien: "Dự kiến", cho_xac_nhan: "Chờ xác nhận", da_phat_sinh: "Đã phát sinh", da_xac_nhan: "Đã xác nhận" };
const TRUONG = { tao: "Tạo việc", cam_ket: "Anh đã hẹn làm", nhac_lai: "Được nhắc lại", han: "Thời hạn", trang_thai: "Trạng thái", tieu_de: "Tiêu đề", linh_vuc: "Lĩnh vực", nguoi_lam: "Người làm", quan_trong: "Mức quan trọng", ly_do_ton: "Lý do tồn", bang_chung: "Bằng chứng hoàn thành", mo_ta: "Ghi chú", du_an: "Dự án", nguoi_giao: "Người giao", buoc_tiep: "Bước tiếp theo" };
const RIENG = !!window.May; // true khi chạy độc lập trên điện thoại
let TOI = "", tab = "hom", loc = "mo", thoai = [], matMang = false;

async function api(duong, gui) {
  if (RIENG) return May.goi(duong, gui);
  let r;
  try { r = await fetch("/api/" + duong, gui === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(gui) }); }
  catch { matMang = true; throw new Error("Không kết nối được với Mây trên máy"); }
  matMang = false;
  const d = await r.json();
  if (!r.ok) throw new Error(d.loi || "Có lỗi");
  return d;
}
// Giữ bản gần nhất để vẫn xem được khi mất kết nối.
async function lay(duong) {
  try { const d = await api(duong); if (RIENG) return d; try { localStorage.setItem("may:" + duong, JSON.stringify(d)); } catch {} return d; }
  catch (e) { const c = matMang && localStorage.getItem("may:" + duong); if (c) return JSON.parse(c); throw e; }
}
const lam = (f) => async (ev) => { ev?.preventDefault?.(); try { await f(ev); } catch (e) { baoLoi(e.message); } };
function baoLoi(chu) { document.querySelector(".bao.tam")?.remove(); const b = h("p", { className: "bao do tam", role: "alert" }, chu); ($("hop").open ? $("hop") : $("man")).prepend(b); b.scrollIntoView({ block: "nearest" }); }

function ngay(s) {
  if (!s) return "Chưa có hạn";
  const d = new Date(s.length > 10 ? s : s + "T00:00"), n = new Date(), c = Math.round((new Date(d).setHours(0, 0, 0, 0) - n.setHours(0, 0, 0, 0)) / 864e5);
  const t = c === 0 ? "Hôm nay" : c === 1 ? "Ngày mai" : c === -1 ? "Hôm qua" : ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"][d.getDay()] + " " + d.getDate() + "/" + (d.getMonth() + 1);
  return s.length > 10 ? t + ", " + s.slice(11, 16) : t;
}
const nut = (chu, f, lop = "") => h("button", { className: "nut " + lop, type: "button", onclick: lam(f) }, chu);
const khoi = (ten, con, trong) => (con.length || trong) && [h("h2", {}, ten), h("div", { className: "nhom" }, con.length ? con : h("p", { className: "trong" }, trong))];
function dongViec(v) {
  const ai = v.trang_thai === "cho_nguoi_khac" ? "Chờ " + v.nguoi_lam : v.nguoi_giao && v.nguoi_giao !== TOI ? v.nguoi_giao + " giao" : v.cam_ket ? "Anh đã hẹn" : "";
  return h("button", { className: "dong", type: "button", onclick: lam(() => moViec(v)) }, h("span", { className: "than" }, h("span", { className: "ten" }, v.tieu_de), h("br"),
    v.qua_han && h("span", { className: "nhan do" }, "Quá hạn"), h("span", { className: "phu" }, [ngay(v.han), ai, v.ten_linh_vuc].filter(Boolean).join(" · "))));
}
const suaViec = async (v, o) => { await api("viec/sua", { id: v.id, ...o }); $("hop").close(); await ve(); };

function dongXacNhan(v) {
  return h("div", { className: "dong" }, h("div", { className: "than" }, h("p", { className: "ten" }, v.tieu_de),
    h("p", { className: "phu" }, [v.nguoi_giao !== TOI ? v.nguoi_giao + " giao" : v.nguoi_lam !== TOI ? "Anh giao " + v.nguoi_lam : "Anh hẹn làm", ngay(v.han)].join(" · ")), h("p", { className: "phu" }, "Vì sao hỏi: " + (v.ly_do || "chưa đủ rõ")),
    h("div", { className: "hang" }, nut(v.nguoi_lam === TOI ? "Là việc của tôi" : "Đúng, theo dõi giúp", () => suaViec(v, { trang_thai: v.nguoi_lam === TOI ? "moi" : "cho_nguoi_khac" }), "chinh"),
      nut("Sửa", () => moViec(v)), nut("Bỏ qua", async () => { await api("viec/bo-qua", { id: v.id }); await ve(); }))));
}
function trangThaiNguon(s) {
  if (s.rieng) return "Dữ liệu chỉ nằm trên điện thoại này";
  const c = s.connector;
  return c.trang_thai === "tot" ? (c.canh_bao ? `Mây Connector: có thể sót tin ở ${c.canh_bao} chỗ` : `Mây Connector: đồng bộ lúc ${c.luc.slice(11, 16)}`) : c.trang_thai === "loi" ? "Mây Connector: đang lỗi, chưa đọc được" : "Mây Connector: chưa nối";
}

const MAN = {
  async hom() {
    const d = await lay("hom-nay"), g = new Date().getHours(), s = d.he_thong;
    TOI = s.ten_toi;
    if (s.rieng && !TOI) return manChao();
    return [
      s.mau && h("p", { className: "bao" }, "DỮ LIỆU GIẢ để xem thử, không phải việc thật"),
      s.tam_dung && h("p", { className: "bao do" }, "Mây đang tạm dừng mọi việc tự động"),
      h("h1", {}, `Chào buổi ${g < 11 ? "sáng" : g < 13 ? "trưa" : g < 18 ? "chiều" : "tối"}, anh ${TOI}`),
      h("p", { className: "phu" }, new Date().toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "long" })),
      h("div", { className: "nhom so" }, [[d.so_mo, "đang mở", "mo"], [d.qua_han.length, "quá hạn", "qua"], [d.cho_nguoi_khac.length, "chờ người khác", "cho"]].map(([n, t, l]) => h("button", { type: "button", onclick: lam(() => { loc = l; return doi("viec"); }) }, h("b", {}, String(n)), h("span", { className: "phu" }, t)))),
      d.tong_ket && h("div", { className: "hang" }, nut(`Tổng kết ngày ${d.tong_ket.ngay.slice(8)}/${d.tong_ket.ngay.slice(5, 7)}`, () => moTongKet(d.tong_ket), "chinh")),
      s.nhac_sao_luu && h("div", { className: "bao", style: "margin-top:14px" }, h("p", {}, s.sao_luu ? "Đã hơn 7 ngày chưa sao lưu." : "Anh chưa có bản sao lưu nào."), h("div", { className: "hang" }, nut("Sao lưu ngay", saoLuu))),
      khoi("Ba việc quan trọng nhất", d.ba_viec.map(dongViec), "Chưa có việc nào. Anh nhập việc ở ô bên dưới."),
      khoi("Mây cần anh xác nhận", d.can_xac_nhan.map(dongXacNhan)),
      khoi("Có vẻ đã xong", d.goi_y_xong.map((v) => h("div", { className: "dong" }, h("div", { className: "than" }, h("p", { className: "ten" }, v.tieu_de), h("p", { className: "phu" }, "Căn cứ: " + v.goi_y_xong),
        h("div", { className: "hang" }, nut("Đã xong", () => suaViec(v, { trang_thai: "hoan_thanh", bang_chung: v.goi_y_xong }), "chinh"), nut("Xem", () => moViec(v))))))),
      khoi("Cần anh trả lời", d.can_phan_hoi.map((t) => h("div", { className: "dong" }, h("div", { className: "than" }, h("p", { className: "ten" }, t.nguoi_gui), h("p", {}, t.chu), h("div", { className: "hang" }, nut("Đã trả lời", async () => { await api("da-tra-loi", { id: t.id }); await ve(); })))))),
      khoi("Lịch hôm nay", d.lich.map(dongLich)), khoi("Sếp giao", d.sep_giao.map(dongViec)), khoi("Đang chờ người khác", d.cho_nguoi_khac.map(dongViec)), khoi("Gia đình", d.gia_dinh.map(dongViec)),
      h("p", { className: "phu", style: "margin-top:22px" }, trangThaiNguon(s)),
    ];
  },
  async viec() {
    const ds = await lay("viec"), dong = (v) => ["hoan_thanh", "da_huy"].includes(v.trang_thai), mo = (v) => !dong(v) && v.trang_thai !== "cho_xac_nhan";
    const L = { mo: ["Đang mở", mo], qua: ["Quá hạn", (v) => mo(v) && v.qua_han], sep: ["Sếp giao", (v) => mo(v) && v.loai === "sep_giao"], cho: ["Chờ người khác", (v) => v.trang_thai === "cho_nguoi_khac"], mua: ["Cần mua", (v) => mo(v) && v.loai === "mua_sam"], xn: ["Chờ xác nhận", (v) => v.trang_thai === "cho_xac_nhan"], xong: ["Đã đóng", dong] };
    const hien = ds.filter(L[loc][1]);
    return [h("h1", {}, "Công việc"), h("label", {}, "Hiển thị", h("select", { onchange: lam((e) => { loc = e.target.value; return ve(); }) }, Object.entries(L).map(([k, [t, f]]) => h("option", { value: k, selected: k === loc }, `${t} (${ds.filter(f).length})`)))),
      h("div", { className: "nhom", style: "margin-top:14px" }, hien.length ? hien.map(loc === "xn" ? dongXacNhan : dongViec) : h("p", { className: "trong" }, "Không có việc nào ở mục này."))];
  },
  async may() {
    return [h("h1", {}, "Mây AI"), h("p", { className: "phu" }, "Bản này hiểu theo quy tắc, xử lý tại máy, chưa nối AI. Anh thử: “chiều mai gửi hồ sơ dự án A”, “chi 45k cà phê”, “đang chờ ai”, “ghi nhớ: …”, “tìm hồ sơ”."),
      RIENG && h("div", { className: "hang" }, nut("Dán tin nhắn để Mây đọc", moDanTin)),
      h("div", { role: "log", "aria-live": "polite", style: "margin-top:12px" }, thoai.map((t) => h("div", {}, h("p", { className: "loi-noi" + (t.toi ? " toi" : "") }, t.chu), t.viec?.length ? h("div", { className: "nhom" }, t.viec.map(dongViec)) : null, t.ghi_nho?.map((g) => h("p", { className: "loi-noi" }, g.chu)))))];
  },
  async lich() {
    const d = await lay("lich"), m = new Map();
    for (const s of d.su_kien) { const k = s.bat_dau.slice(0, 10); m.set(k, [...(m.get(k) || []), dongLich(s)]); }
    for (const v of d.viec) { const k = v.han.slice(0, 10); m.set(k, [...(m.get(k) || []), dongViec(v)]); }
    return [h("h1", {}, "Lịch"), h("p", { className: "phu" }, "Thêm lịch bằng ô bên dưới, ví dụ: “họp thẩm định 9h ngày mai”."), [...m].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, c]) => khoi(ngay(k), c)), !m.size && h("p", { className: "trong" }, "Chưa có lịch hay việc có hạn.")];
  },
  async ca() {
    const d = await lay("ca-nhan"), s = d.he_thong; TOI = s.ten_toi; const tien = (n) => n.toLocaleString("vi-VN") + " đ";
    const thang = new Date().toLocaleDateString("sv").slice(0, 7), cong = (c) => d.giao_dich.filter((g) => g.chieu === c && ["da_xac_nhan", "da_phat_sinh"].includes(g.trang_thai) && g.luc.startsWith(thang)).reduce((a, g) => a + g.so_tien, 0);
    return [h("h1", {}, "Cá nhân"),
      h("h2", {}, "Thu chi tháng này"), h("p", {}, `Chi ${tien(cong("chi"))}, thu ${tien(cong("thu"))}`), h("p", { className: "phu" }, "Chỉ tính khoản đã phát sinh hoặc đã xác nhận."),
      h("div", { className: "nhom", style: "margin-top:8px" }, d.giao_dich.length ? d.giao_dich.map((g) => h("div", { className: "dong" }, h("div", { className: "than" }, h("p", { className: "ten" }, (g.chieu === "thu" ? "Thu " : "Chi ") + tien(g.so_tien)), h("p", { className: "phu" }, g.noi_dung),
        h("div", { className: "hang" }, h("select", { "aria-label": "Trạng thái khoản tiền", style: "width:auto", onchange: lam(async (e) => { await api("giao-dich", { id: g.id, trang_thai: e.target.value }); await ve(); }) }, Object.entries(TIEN).map(([k, t]) => h("option", { value: k, selected: k === g.trang_thai }, t))),
          nut("Xóa", () => hoiXoa("khoản này", "giao-dich/xoa", g.id), "do"))))) : h("p", { className: "trong" }, "Nhập “chi 45k cà phê” để ghi khoản đầu tiên.")),
      khoi("Người liên hệ", d.danh_ba.map((n) => h("div", { className: "dong", style: "align-items:center" }, h("span", { className: "than ten" }, n.ten), h("select", { "aria-label": "Vai trò của " + n.ten, style: "width:auto", onchange: lam(async (e) => { await api("danh-ba", { ten: n.ten, vai_tro: e.target.value }); await ve(); }) }, Object.entries(VT).map(([k, t]) => h("option", { value: k, selected: k === n.vai_tro }, t)))))),
      khoi("Bộ nhớ của Mây", d.ghi_nho.map((g) => h("div", { className: "dong", style: "align-items:center" }, h("div", { className: "than" }, h("p", {}, g.chu), h("p", { className: "phu" }, `${g.nguon}, ${ngay(g.luc.slice(0, 10))}`)), nut("Quên", () => hoiXoa("ghi nhớ này", "ghi-nho/xoa", g.id), "do"))), "Nhập “ghi nhớ: …” để Mây nhớ lâu dài."),
      s.rieng && mucRieng(s),
      h("h2", {}, "Hệ thống"), h("div", { className: "nhom" }, h("div", { className: "dong", style: "align-items:center" }, h("span", { className: "than" }, s.tam_dung ? "Việc tự động đang tạm dừng" : "Việc tự động đang chạy"), nut(s.tam_dung ? "Chạy tiếp" : "Tạm dừng", async () => { await api("cau-hinh", { tam_dung: !s.tam_dung }); await ve(); })),
        h("div", { className: "dong", style: "align-items:center" }, h("span", { className: "than" }, "Giờ mở tổng kết ngày"), h("input", { type: "time", value: s.gio_tong_ket, "aria-label": "Giờ mở tổng kết ngày", style: "width:auto", onchange: lam(async (e) => { await api("cau-hinh", { gio_tong_ket: e.target.value }); }) })),
        h("div", { className: "dong" }, h("div", { className: "than phu" }, h("p", {}, trangThaiNguon(s)), h("p", {}, `Đã tiếp nhận ${s.so_tin} tin`), h("p", {}, s.sao_luu ? "Sao lưu gần nhất: " + ngay(s.sao_luu.slice(0, 16)) : s.mau ? "Bản dữ liệu giả không sao lưu" : "Chưa có bản sao lưu"), h("p", {}, "Phiên bản " + s.ban))))];
  },
};
const dongLich = (s) => h("div", { className: "dong", style: "align-items:center" }, h("span", { className: "nhan" }, s.bat_dau.slice(11, 16)), h("span", { className: "than ten" }, s.tieu_de), nut("Xóa", () => hoiXoa("lịch này", "lich/xoa", s.id), "do"));

function mo(...con) { $("hop").replaceChildren(...con.flat(9).filter(Boolean)); if (!$("hop").open) $("hop").showModal(); $("hop").scrollTop = 0; }
const dongHop = () => $("hop").close();
function hoiXoa(ten, duong, id) { mo(h("h1", {}, `Xóa ${ten}?`), h("p", { className: "phu" }, "Xóa rồi không lấy lại được trên màn hình này."), h("div", { className: "hang" }, nut("Xóa", async () => { await api(duong, { id }); dongHop(); await ve(); }, "do"), nut("Giữ lại", dongHop))); }

async function moViec(v) {
  const ls = await api(`viec/${v.id}/lich-su`).catch(() => []), o = {};
  const f = (k, the) => { o[k] = the; return the; }, chon = (k, ds) => f(k, h("select", {}, Object.entries(ds).map(([a, b]) => h("option", { value: a, selected: String(a) === String(v[k]) }, b))));
  const doc = (k, x) => k === "trang_thai" ? TT[x] || x : k === "han" ? ngay(x) : k === "linh_vuc" ? LV[x] || x : x || "trống";
  const luu = async (them = {}) => {
    const g = { tieu_de: o.tieu_de.value, trang_thai: o.trang_thai.value, linh_vuc: o.linh_vuc.value, quan_trong: +o.quan_trong.value, nguoi_lam: o.nguoi_lam.value.trim() || TOI, mo_ta: o.mo_ta.value, han: o.ngay.value ? o.ngay.value + (o.gio.value ? "T" + o.gio.value : "") : null, ...them };
    await suaViec(v, Object.fromEntries(Object.entries(g).filter(([k, x]) => x !== v[k])));
  };
  mo(h("form", { onsubmit: lam(() => luu()) }, h("p", { className: "phu" }, `${v.ma} · ${v.nguon}`),
    h("label", {}, "Việc", f("tieu_de", h("input", { value: v.tieu_de, required: true, maxLength: 200 }))),
    h("div", { style: "display:grid;grid-template-columns:1fr 1fr;gap:0 10px" }, h("label", {}, "Hạn", f("ngay", h("input", { type: "date", value: (v.han || "").slice(0, 10) }))), h("label", {}, "Giờ (nếu có)", f("gio", h("input", { type: "time", value: (v.han || "").slice(11, 16) }))),
      h("label", {}, "Trạng thái", chon("trang_thai", TT)), h("label", {}, "Lĩnh vực", chon("linh_vuc", LV)), h("label", {}, "Quan trọng", chon("quan_trong", { 1: "Thấp", 2: "Vừa", 3: "Cao" })), h("label", {}, "Người làm", f("nguoi_lam", h("input", { value: v.nguoi_lam })))),
    v.han_goc && h("p", { className: "phu", style: "margin-top:8px" }, `Hạn lấy từ câu: “${v.han_goc}”`), v.lich_nhac && h("p", { className: "phu" }, "Nhắc: " + v.lich_nhac), v.buoc_tiep && h("p", { className: "phu" }, "Bước tiếp: " + v.buoc_tiep),
    h("label", {}, "Ghi chú", f("mo_ta", h("textarea", { rows: 3, value: v.mo_ta }))),
    h("div", { className: "hang" }, h("button", { className: "nut chinh" }, "Lưu"), v.trang_thai !== "hoan_thanh" && nut("Đã xong", () => luu({ trang_thai: "hoan_thanh", bang_chung: "Anh xác nhận" })), RIENG && v.han && nut("Nhắc bằng Lịch iPhone", () => giaoTep(`nhac_${v.ma}.ics`, May.taoIcs({ uid: `may-${v.ma}-${v.id}`, han: v.han, ten: v.tieu_de }), "text/calendar")), nut("Đóng", dongHop)),
    h("h2", {}, "Lịch sử"), h("div", {}, ls.map((l) => h("p", { className: "phu" }, `${l.luc.slice(8, 10)}/${l.luc.slice(5, 7)} ${l.luc.slice(11, 16)} · ${TRUONG[l.truong] || l.truong}` + (["tao", "cam_ket", "nhac_lai"].includes(l.truong) ? "" : `: ${doc(l.truong, l.cu)} thành ${doc(l.truong, l.moi)}`) + ` (${l.nguon})`)))));
}

function moTongKet(t) {
  const kq = t.hoi_viec.map((v) => ({ id: v.id, ket_qua: "", o: null })), tl = {};
  mo(h("form", { onsubmit: lam(async () => {
    await api("tong-ket", { ngay: t.ngay, viec: kq.filter((k) => k.ket_qua).map((k) => ({ id: k.id, ket_qua: k.ket_qua, ly_do: k.o?.value || "" })), tra_loi: Object.fromEntries(Object.entries(tl).map(([k, e]) => [k, e.value])) }); dongHop(); await ve();
  }) }, h("h1", {}, `Tổng kết ngày ${t.ngay.slice(8)}/${t.ngay.slice(5, 7)}`), t.da_xong.length ? h("p", { className: "phu" }, `Đã xong ${t.da_xong.length} việc: ${t.da_xong.map((x) => x.tieu_de).join("; ")}`) : null,
    khoi("Các việc này thế nào rồi?", t.hoi_viec.map((v, i) => {
      const ly = h("input", { placeholder: "Vì sao còn tồn? (không bắt buộc)", "aria-label": "Lý do tồn: " + v.tieu_de, hidden: true, style: "margin-top:8px" }); kq[i].o = ly;
      return h("div", { className: "dong" }, h("div", { className: "than" }, h("p", { className: "ten" }, v.tieu_de), h("p", { className: "phu" }, ngay(v.han)), h("select", { "aria-label": "Kết quả: " + v.tieu_de, style: "margin-top:8px", onchange: (e) => { kq[i].ket_qua = e.target.value; ly.hidden = e.target.value !== "ton"; } }, h("option", { value: "" }, "Chưa trả lời"), h("option", { value: "xong" }, "Đã xong"), h("option", { value: "ton" }, "Còn tồn")), ly));
    })), t.cho_ai.length ? h("p", { className: "phu", style: "margin-top:12px" }, "Đang chờ: " + t.cho_ai.map((v) => `${v.nguoi_lam} (${v.tieu_de})`).join("; ")) : null,
    t.cau_hoi.map(([k, c]) => h("label", {}, c, (tl[k] = h("textarea", { rows: 2, placeholder: k === "chuan_bi" ? "" : "Mỗi việc một dòng, để trống nếu không có" })))),
    h("div", { className: "hang" }, h("button", { className: "nut chinh" }, "Chốt tổng kết"), nut("Để sau", dongHop))));
}

// ---------- Chỉ dùng khi chạy độc lập trên điện thoại ----------
function manChao() {
  const cai = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true, t = h("input", { required: true, maxLength: 40, autocomplete: "given-name", placeholder: "Tên người khác hay gọi anh" });
  return [h("h1", {}, "Chào anh, tôi là Mây"), h("p", {}, "Mây chạy ngay trên điện thoại này. Việc, thu chi và ghi nhớ của anh không gửi đi đâu."),
    !cai && [h("h2", {}, "Cài lên màn hình chính trước"), h("div", { className: "nhom" }, ["Mở trang này bằng Safari.", "Bấm nút Chia sẻ, chọn “Thêm vào MH chính”.", "Mở Mây từ biểu tượng mới rồi mới nhập dữ liệu, vì dữ liệu nhập trong Safari không chuyển sang app."].map((c, i) => h("div", { className: "dong" }, h("span", { className: "nhan" }, String(i + 1)), h("span", { className: "than" }, c))))],
    h("form", { onsubmit: lam(async () => { await api("dat-ten", { ten: t.value }); await ve(); }) }, h("label", {}, "Mây gọi anh là gì? Tên này giúp Mây nhận ra việc giao cho anh.", t), h("div", { className: "hang" }, h("button", { className: "nut chinh" }, cai ? "Bắt đầu" : "Dùng thử ngay tại đây"), nut("Khôi phục từ bản sao lưu", chonKhoiPhuc)))];
}
async function giaoTep(ten, chu, loai) {
  const f = new File([chu], ten, { type: loai });
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e.name === "AbortError") return false; } }
  const u = URL.createObjectURL(f), a = h("a", { href: u, download: ten }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  return true;
}
async function saoLuu() {
  const d = await api("xuat");
  if (await giaoTep(`may_sao_luu_${d.xuat_luc.slice(0, 16).replace(/[-:]/g, "").replace("T", "_")}.json`, JSON.stringify(d), "application/json")) { await api("cau-hinh", { da_sao_luu: true }); await ve(); }
}
function chonKhoiPhuc() {
  const i = h("input", { type: "file", accept: ".json,application/json", hidden: true, onchange: lam(async () => {
    const f = i.files[0]; i.remove(); if (!f) return;
    if (f.size > 50e6) throw new Error("Tệp quá lớn");
    const chu = await f.text(), moi = May.docSaoLuu(chu), cu = await api("viec");
    mo(h("h1", {}, "Khôi phục bản này?"), h("p", {}, `Bản sao lưu có ${moi.viec.length} việc, ${moi.giao_dich.length} khoản tiền, ${moi.ghi_nho.length} ghi nhớ.`), cu.length ? h("p", { className: "bao do", style: "margin-top:12px" }, `Toàn bộ dữ liệu đang có trên máy (${cu.length} việc) sẽ bị thay thế.`) : null,
      h("div", { className: "hang" }, nut("Khôi phục", async () => { await May.khoiPhuc(chu); dongHop(); await doi("hom"); }, cu.length ? "do" : "chinh"), cu.length ? nut("Sao lưu bản hiện tại trước", saoLuu) : null, nut("Thôi", dongHop)));
  }) });
  document.body.append(i); i.click();
}
function mucRieng(s) {
  const n = new Date(), hom = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
  return [h("h2", {}, "Sao lưu và nhắc giờ"), h("div", { className: "nhom" },
    h("div", { className: "dong" }, h("div", { className: "than" }, h("p", {}, "Lưu một tệp vào ứng dụng Tệp hoặc iCloud Drive. Ai có tệp này đều đọc được nội dung."), h("div", { className: "hang" }, nut("Sao lưu", saoLuu), nut("Khôi phục", chonKhoiPhuc)))),
    h("div", { className: "dong" }, h("div", { className: "than" }, h("p", {}, `Khi Mây đóng, iPhone không cho Mây tự nhắc. Thêm lịch lặp hằng ngày để ứng dụng Lịch nhắc anh lúc ${s.gio_tong_ket}.`), h("div", { className: "hang" }, nut("Thêm nhắc tổng kết", () => giaoTep("nhac_tong_ket.ics", May.taoIcs({ uid: "may-tong-ket", han: `${hom}T${s.gio_tong_ket}`, ten: "Mở Mây để tổng kết ngày", hang_ngay: true }), "text/calendar"))))),
    h("form", { className: "dong", style: "align-items:end", onsubmit: lam(async (e) => { await api("dat-ten", { ten: e.target.ten.value }); await ve(); }) }, h("label", { className: "than", style: "margin:0" }, "Tên của anh", h("input", { name: "ten", value: s.ten_toi, maxLength: 40, required: true })), h("button", { className: "nut" }, "Đổi")))];
}
async function moDanTin() {
  const { danh_ba } = await api("ca-nhan"), f = {}, g = (k, e) => (f[k] = e), ds = h("datalist", { id: "ds_ten" }, danh_ba.map((n) => h("option", { value: n.ten })));
  const an = () => { f.o_nguoi.hidden = !f.nhom.checked || f.toi.checked; f.o_vai.hidden = f.nhom.checked && f.toi.checked; f.vai.value = danh_ba.find((n) => n.ten === (f.nhom.checked ? f.nguoi : f.ht).value.trim())?.vai_tro ?? f.vai.value; };
  const o_check = (k, chu) => h("label", { style: "display:flex;gap:10px;align-items:center;font-size:16px;color:inherit" }, g(k, h("input", { type: "checkbox", style: "width:22px;min-height:22px;margin:0", onchange: an })), chu);
  const kq = h("p", { role: "status", style: "margin-top:12px;font-weight:600" });
  mo(h("form", { onsubmit: lam(async () => {
    const r = await api("dan-tin", { chu: f.chu.value, hoi_thoai: f.ht.value, nguoi_gui: f.nhom.checked ? f.nguoi.value : f.ht.value, cua_toi: f.toi.checked, nhom: f.nhom.checked, vai_tro: f.vai.value });
    kq.textContent = r.trung ? "Tin này Mây đã đọc hôm nay." : r.loai === "can_phan_hoi" ? "Tin này cần anh trả lời, Mây đã đưa vào Hôm nay." : r.loai === "bao_xong" ? (r.nhiem_vu ? "Mây ghi là có vẻ đã xong, anh xác nhận ở Hôm nay." : "Mây chưa thấy việc nào khớp để đóng.") : r.loai === "khong_can" ? "Mây không thấy việc cần làm: " + r.ly_do + "." : r.tao_moi ? "Mây đã ghi một việc mới." : "Mây đã cập nhật việc đang có.";
    f.chu.value = ""; await ve();
  }) }, h("h1", {}, "Dán tin nhắn"), h("p", { className: "phu" }, "Mỗi lần một tin. Mây đọc ngay trên máy, không gửi đi đâu."), ds,
    h("label", {}, "Người hoặc nhóm chat", g("ht", h("input", { required: true, maxLength: 80, list: "ds_ten", autocomplete: "off", onchange: an }))), o_check("toi", "Tin này do tôi gửi"), o_check("nhom", "Đây là nhóm chat"),
    g("o_nguoi", h("label", { hidden: true }, "Ai gửi trong nhóm", g("nguoi", h("input", { maxLength: 80, list: "ds_ten", autocomplete: "off", onchange: an })))),
    g("o_vai", h("label", {}, "Người này là", g("vai", h("select", {}, Object.entries(VT).map(([k, t]) => h("option", { value: k }, t)))))),
    h("label", {}, "Nội dung tin", g("chu", h("textarea", { rows: 4, required: true, maxLength: 5000 }))), kq, h("div", { className: "hang" }, h("button", { className: "nut chinh" }, "Đọc tin"), nut("Đóng", dongHop))));
}
if (RIENG) {
  navigator.storage?.persist?.().catch(() => {}); // xin iPhone giữ dữ liệu lâu dài; không chắc được chấp nhận nên vẫn cần sao lưu
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
}

let luot = 0;
async function ve() {
  const l = ++luot, t = tab; let con;
  try { con = await MAN[t](); } catch (e) { con = [h("p", { className: "bao do", role: "alert" }, e.message + (RIENG ? "" : ". Anh mở lại cửa sổ Mây trên máy rồi thử lại.")), nut("Thử lại", ve)]; }
  if (l !== luot) return;
  if (matMang) con.unshift(h("p", { className: "bao do" }, "Mất kết nối với Mây. Đây là bản xem gần nhất."));
  $("man").replaceChildren(...con.flat(9).filter((x) => x !== null && x !== undefined && x !== false && x !== 0));
  $("tab").replaceChildren(...TAB.map(([k, n]) => h("button", { type: "button", "aria-current": k === tab ? "page" : false, onclick: lam(() => doi(k)) }, n)));
}
async function doi(k) { tab = k; await ve(); scrollTo(0, 0); }
$("nhap").addEventListener("submit", lam(async () => {
  const o = $("o"), chu = o.value.trim(); if (!chu) return;
  const r = await api("noi", { chu }); o.value = "";
  thoai.push({ toi: true, chu }, { chu: r.tra_loi, viec: r.viec, ghi_nho: r.ghi_nho }); thoai = thoai.slice(-60);
  tab = "may"; await ve(); scrollTo(0, document.body.scrollHeight);
}));
// Tự làm mới khi anh không đang gõ dở hay mở hộp thoại.
setInterval(() => { if (!document.hidden && !$("hop").open && ["INPUT", "SELECT", "TEXTAREA"].indexOf(document.activeElement?.tagName) < 0) ve(); }, 20000);
document.addEventListener("visibilitychange", () => { if (!document.hidden && !$("hop").open) ve(); });
ve();
