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
const TAB = [["hom", "Hôm nay", "M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"], ["viec", "Công việc", "M10 6h10M10 12h10M10 18h10M4 6l1.2 1.2L7.5 5M4 12l1.2 1.2L7.5 11M4 18l1.2 1.2L7.5 17"], ["may", "Mây AI", "M7 18.5a4.2 4.2 0 0 1-.4-8.4A5.6 5.6 0 0 1 17.2 9.6a4.5 4.5 0 0 1-.4 8.9z"], ["lich", "Lịch", "M5 6h14v14H5zM5 10.5h14M9 3.5V7M15 3.5V7"], ["ca", "Cá nhân", "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5a7.5 7.5 0 0 1 15 0z"]];
function hinh(net) { const n = "http://www.w3.org/2000/svg", s = document.createElementNS(n, "svg"), p = document.createElementNS(n, "path"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); p.setAttribute("d", net); s.append(p); return s; }
const LV = { cong_ty: "Công ty", du_an: "Dự án", gia_dinh: "Gia đình", ca_nhan: "Cá nhân", tai_chinh: "Tài chính", suc_khoe: "Sức khỏe", quan_he: "Quan hệ", hoc_tap: "Học tập", y_tuong: "Ý tưởng" };
const TT = { moi: "Mới tiếp nhận", cho_xac_nhan: "Chờ xác nhận", da_len_ke_hoach: "Đã lên kế hoạch", dang_lam: "Đang thực hiện", cho_nguoi_khac: "Chờ người khác", tam_hoan: "Tạm hoãn", hoan_thanh: "Hoàn thành", da_huy: "Đã hủy" };
const VT = { "": "Chưa rõ", sep: "Sếp", dong_nghiep: "Đồng nghiệp", gia_dinh: "Gia đình", khac: "Khác" };
const TIEN = { du_kien: "Dự kiến", cho_xac_nhan: "Chờ xác nhận", da_phat_sinh: "Đã phát sinh", da_xac_nhan: "Đã xác nhận" };
const TRUONG = { tao: "Tạo việc", cam_ket: "Anh đã hẹn làm", nhac_lai: "Được nhắc lại", han: "Thời hạn", trang_thai: "Trạng thái", tieu_de: "Tiêu đề", linh_vuc: "Lĩnh vực", nguoi_lam: "Người làm", quan_trong: "Mức quan trọng", ly_do_ton: "Lý do tồn", bang_chung: "Bằng chứng hoàn thành", mo_ta: "Ghi chú", du_an: "Dự án", nguoi_giao: "Người giao", muc_excel: "Hạng mục Excel", buoc_tiep: "Bước tiếp theo" };
const RIENG = !!window.May; // true khi chạy độc lập trên điện thoại
const APP = window.MayApp; // chỉ có trong app iPhone đóng gói
const NHAC = APP || window.MayNhac; // cách nhắc khi Mây đang đóng, nếu máy hỗ trợ
let XL = null; // danh mục dự án, hạng mục trong file Excel theo dõi; null khi chưa ghép máy tính
let TOI = "", tab = "hom", loc = "mo", muc = "", tim = "", tuan = 0, chonNgay = "", thoai = [], matMang = false, chao = false, ban = false;
const moRong = new Set();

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
function baoLoi(chu) { document.querySelector(".bao.tam")?.remove(); if (!$("hop").open && !$("duoi").hidden) return noi(chu, null, true); const b = h("p", { className: "bao do tam", role: "alert" }, chu); $("hop").open ? $("hop").querySelector(".dau").after(b) : $("man").prepend(b); b.scrollIntoView({ block: "nearest" }); }
// Thanh báo ngắn phía trên ô nhập. nutPhu là [chữ, việc làm], ví dụ Hoàn tác.
let hen = 0;
function noi(chu, nutPhu, loi = false, giu = false) {
  clearTimeout(hen); const n = $("noi"), tat = () => { n.hidden = true; };
  n.className = loi ? "do" : ""; n.replaceChildren(h("span", {}, chu), ...(nutPhu ? [h("button", { type: "button", onclick: lam(async () => { tat(); await nutPhu[1](); }) }, nutPhu[0])] : [])); n.hidden = false;
  if (!giu) hen = setTimeout(tat, nutPhu || loi ? 7000 : 3000);
}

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
  const x = daDong(v);
  return h("div", { className: "dong viec" + (x ? " xong" : "") }, h("button", { className: "tich" + (x ? " xong" : ""), type: "button", "aria-label": (x ? "Mở lại: " : "Đánh dấu xong: ") + v.tieu_de, onclick: lam(() => !x && XL?.length ? moGhi(v, true) : suaViec(v, x ? { trang_thai: "moi" } : { trang_thai: "hoan_thanh", bang_chung: "Anh xác nhận" })) }, h("i", {}, x && hinh(v.trang_thai === "da_huy" ? "M6 6l12 12M18 6L6 18" : "M5 12.5l4.5 4.5L19 7.5"))),
    h("button", { className: "mo", type: "button", onclick: lam(() => moViec(v)) }, h("span", { className: "ten" }, v.tieu_de), h("br"),
    v.qua_han && h("span", { className: "nhan do" }, "Quá hạn"), v.quan_trong === 3 && !x && h("span", { className: "nhan vang" }, "Ưu tiên"), h("span", { className: "phu" }, [ngay(v.han), ai, v.ten_linh_vuc, nguonNgoai(v)].filter(Boolean).join(" · "))));
}
const daDong = (v) => ["hoan_thanh", "da_huy"].includes(v.trang_thai);
const hoanTac = (v) => ["Hoàn tác", async () => { await api("viec/sua", { id: v.id, trang_thai: v.trang_thai, bang_chung: v.bang_chung || "" }); await ve(); }];
async function suaViec(v, o) {
  await api("viec/sua", { id: v.id, ...o }); $("hop").close(); await ve();
  if (o.trang_thai === "hoan_thanh" || o.trang_thai === "da_huy") noi((o.trang_thai === "da_huy" ? "Đã hủy: " : "Đã xong: ") + (v.tieu_de.length > 48 ? v.tieu_de.slice(0, 47).trim() + "…" : v.tieu_de), hoanTac(v)); else noi(daDong(v) && o.trang_thai ? "Đã mở lại việc" : "Đã lưu");
}
// Danh sách dài chỉ hiện phần đầu, bấm để xem hết.
const rutGon = (ma, ds, n = 5) => moRong.has(ma) || ds.length <= n + 1 ? ds : [...ds.slice(0, n), h("button", { className: "dong", type: "button", style: "min-height:48px;color:var(--chinh);font-weight:600", onclick: lam(() => { moRong.add(ma); return ve(); }) }, `Xem cả ${ds.length} mục`)];

function dongXacNhan(v) {
  return h("div", { className: "dong" }, h("div", { className: "than" }, h("p", { className: "ten" }, v.tieu_de),
    h("p", { className: "phu" }, [v.nguoi_giao !== TOI ? v.nguoi_giao + " giao" : v.nguoi_lam !== TOI ? "Anh giao " + v.nguoi_lam : "Anh hẹn làm", ngay(v.han), nguonNgoai(v)].filter(Boolean).join(" · ")), h("p", { className: "phu" }, "Vì sao hỏi: " + (v.ly_do || "chưa đủ rõ")),
    h("div", { className: "hang" }, nut(v.nguoi_lam === TOI ? "Là việc của tôi" : "Đúng, theo dõi giúp", () => suaViec(v, { trang_thai: v.nguoi_lam === TOI ? "moi" : "cho_nguoi_khac" }), "chinh"),
      nut("Sửa", () => moViec(v)), nut("Bỏ qua", async () => { await api("viec/bo-qua", { id: v.id }); await ve(); noi("Đã bỏ qua đề xuất", hoanTac(v)); }))));
}
function trangThaiNguon(s) {
  if (s.rieng) return XL ? "Dữ liệu nằm trên điện thoại và máy tính của anh" : "Dữ liệu chỉ nằm trên điện thoại này";
  const c = s.connector;
  return c.trang_thai === "tot" ? (c.canh_bao ? `Mây Connector: có thể sót tin ở ${c.canh_bao} chỗ` : `Mây Connector: đồng bộ lúc ${c.luc.slice(11, 16)}`) : c.trang_thai === "loi" ? "Mây Connector: đang lỗi, chưa đọc được" : "Mây Connector: chưa nối";
}

const HINH = { tien: "M4 7h16v11H4zM4 10.5h16M8 15h3", nguoi: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20a6 6 0 0 1 12 0M16 4.5a3.5 3.5 0 0 1 0 6.5M17.5 14.5A6 6 0 0 1 21 20", nho: "M7 4h10v16l-5-3.5L7 20z", nhac: "M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5h4", may: "M4 5h16v11H4zM9 20h6M12 16v4", luu: "M12 4v10M8 10.5l4 4 4-4M5 19.5h14", so: "M6 3.5h12v17H6zM9 8h6M9 12h6M9 16h3", he: "M12 8.5v0M12 11.5v5M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z" };
const ngaySo = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv"); };
const boDau = (x) => String(x ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/\s+/g, " ").trim();
const nguonNgoai = (v) => /^(Zalo|Outlook|Teams)/.exec(v.nguon || "")?.[1];
const ngayXong = (v) => (v.trang_thai === "hoan_thanh" ? (v.xong_luc || v.cap_nhat || "").slice(0, 10) : "");
// Gom việc theo hạn, giữ thứ tự ưu tiên trong từng nhóm.
function theoHan(ds) {
  const n = ngaySo(0), mai = ngaySo(1), cuoi = ngaySo(7 - (new Date().getDay() || 7)), T = ["Quá hạn", "Hôm nay", "Ngày mai", "Tuần này", "Sau tuần này", "Chưa có hạn"], g = new Map(T.map((x) => [x, []]));
  for (const v of ds) { const k = (v.han || "").slice(0, 10); g.get(v.qua_han ? T[0] : !k ? T[5] : k <= n ? T[1] : k === mai ? T[2] : k <= cuoi ? T[3] : T[4]).push(v); }
  return [...g].filter(([, x]) => x.length);
}
function tienDo(ds) {
  const n = ngaySo(0), xong = ds.filter((v) => ngayXong(v) === n).length, con = ds.filter((v) => !daDong(v) && !["cho_xac_nhan", "tam_hoan"].includes(v.trang_thai) && v.han && v.han.slice(0, 10) <= n).length, tong = xong + con;
  return h("div", { className: "tien-do" }, h("p", {}, !tong ? "Hôm nay chưa có việc nào đến hạn" : con ? `Hôm nay xong ${xong} trên ${tong} việc` : `Đã xong cả ${tong} việc của hôm nay`), h("div", { className: "vach", "aria-hidden": "true" }, h("i", { style: `width:${tong ? Math.round((xong / tong) * 100) : 0}%` })));
}

// Báo cáo công việc để chép hoặc gửi đi. Mặc định bỏ việc cá nhân, gia đình.
function chuBaoCao(ds, kieu, caNhan) {
  const n = ngaySo(0), thu = (new Date().getDay() + 6) % 7, tu = kieu === "tuan" ? ngaySo(-thu) : n, den = kieu === "tuan" ? ngaySo(6 - thu) : n, tiep = kieu === "tuan" ? ngaySo(13 - thu) : ngaySo(1), d = (x) => `${x.slice(8, 10)}/${x.slice(5, 7)}`;
  const cv = ds.filter((v) => caNhan || ["cong_ty", "du_an"].includes(v.linh_vuc)), mo = cv.filter((v) => !daDong(v) && !["cho_xac_nhan", "tam_hoan"].includes(v.trang_thai)), lam = mo.filter((v) => v.trang_thai !== "cho_nguoi_khac");
  const han = (v) => (v.han ? `hạn ${d(v.han)}${v.han.length > 10 ? " lúc " + v.han.slice(11, 16) : ""}` : ""), dong = (v, ...x) => { const c = x.filter(Boolean).join(", "); return `- ${v.tieu_de}${c ? ` (${c})` : ""}`; }, giao = (v) => v.nguoi_giao && v.nguoi_giao !== TOI && `${v.nguoi_giao} giao`;
  const P = [["Đã hoàn thành", cv.filter((v) => { const x = ngayXong(v); return x && x >= tu && x <= den; }).map((v) => dong(v, giao(v)))], ["Đang thực hiện", lam.filter((v) => !v.qua_han && (v.trang_thai === "dang_lam" || !v.han || v.han.slice(0, 10) <= den)).map((v) => dong(v, han(v), giao(v)))], ["Quá hạn", lam.filter((v) => v.qua_han).map((v) => dong(v, han(v), giao(v), v.ly_do_ton))],
    ["Chờ phản hồi", mo.filter((v) => v.trang_thai === "cho_nguoi_khac").map((v) => dong(v, "chờ " + v.nguoi_lam, han(v)))], [kieu === "tuan" ? "Kế hoạch tuần sau" : "Kế hoạch ngày mai", lam.filter((v) => v.trang_thai !== "dang_lam" && v.han && v.han.slice(0, 10) > den && v.han.slice(0, 10) <= tiep).map((v) => dong(v, han(v), giao(v)))]];
  return { chu: [kieu === "tuan" ? `BÁO CÁO CÔNG VIỆC TUẦN ${d(tu)} - ${d(den)}/${den.slice(0, 4)}` : `BÁO CÁO CÔNG VIỆC NGÀY ${d(n)}/${n.slice(0, 4)}`, `Người báo cáo: ${TOI}`, ...P.map(([t, x], i) => `\n${i + 1}. ${t}${x.length ? ` (${x.length})` : ""}\n${x.join("\n") || "- Không có"}`)].join("\n"), sau: lam.filter((v) => v.trang_thai !== "dang_lam" && v.han && v.han.slice(0, 10) > tiep).length, bo: ds.filter((v) => !cv.includes(v) && (!daDong(v) || (ngayXong(v) >= tu && ngayXong(v) <= den)) && v.trang_thai !== "cho_xac_nhan").length };
}
async function moBaoCao(kieu, caNhan = false) {
  const ds = await lay("viec"), r = chuBaoCao(ds, kieu, caNhan), o = h("textarea", { className: "tu bao-cao", value: r.chu, "aria-label": "Nội dung báo cáo", oninput: (e) => gian(e.target) });
  mo("Báo cáo công việc", h("div", { className: "chon" }, [["ngay", "Hôm nay"], ["tuan", "Tuần này"]].map(([k, t]) => h("button", { type: "button", "aria-pressed": String(k === kieu), onclick: lam(() => moBaoCao(k, caNhan)) }, t)), h("button", { type: "button", "aria-pressed": String(caNhan), onclick: lam(() => moBaoCao(kieu, !caNhan)) }, "Tính cả việc cá nhân")),
    (!caNhan && r.bo) || r.sau ? h("p", { className: "phu", style: "margin-top:10px" }, [!caNhan && r.bo && `Chưa tính ${r.bo} việc thuộc lĩnh vực khác Công ty và Dự án.`, r.sau && `Chưa ghi ${r.sau} việc có hạn xa hơn.`].filter(Boolean).join(" ")) : null, h("label", {}, "Anh sửa được trước khi gửi", o),
    h("div", { className: "chan" }, nut("Chép báo cáo", async () => { try { await navigator.clipboard.writeText(o.value); } catch { o.select(); throw new Error("Chưa chép được. Anh chạm giữ vào nội dung rồi chọn Sao chép."); } ban = false; dongHop(); noi("Đã chép báo cáo"); }, "chinh"),
      !APP && navigator.share && nut("Chia sẻ", async () => { try { await navigator.share({ text: o.value }); ban = false; } catch (e) { if (e.name !== "AbortError") throw new Error("Chưa chia sẻ được. Anh dùng Chép báo cáo."); } })));
}

const MAN = {
  async hom() {
    const [d, tatCa, thieu] = await Promise.all([lay("hom-nay"), lay("viec"), chuaGhi()]), g = new Date().getHours(), s = d.he_thong;
    TOI = s.ten_toi; chao = !!s.rieng && !TOI;
    if (chao) return manChao();
    const da = new Set(d.ba_viec.map((v) => v.id)), con = (ds) => ds.filter((v) => !da.has(v.id) && da.add(v.id)), sep = con(d.sep_giao), nha = con(d.gia_dinh);
    return [
      s.mau && h("p", { className: "bao" }, "DỮ LIỆU GIẢ để xem thử, không phải việc thật"),
      s.tam_dung && h("p", { className: "bao do" }, "Mây đang tạm dừng mọi việc tự động"),
      h("p", { className: "ngay-lon" }, new Date().toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "long" })),
      h("h1", {}, `Chào buổi ${g < 11 ? "sáng" : g < 13 ? "trưa" : g < 18 ? "chiều" : "tối"}, anh ${TOI}`),
      tienDo(tatCa),
      h("div", { className: "nhom so" }, [[d.so_mo, "đang mở", "mo"], [d.qua_han.length, "quá hạn", "qua"], [d.cho_nguoi_khac.length, "chờ người khác", "cho"]].map(([n, t, l]) => h("button", { type: "button", className: l === "qua" && n ? "do" : "", onclick: lam(() => { loc = l; return doi("viec"); }) }, h("b", {}, String(n)), h("span", { className: "phu" }, t)))),
      h("div", { className: "hang" }, d.tong_ket && nut(`Tổng kết ngày ${d.tong_ket.ngay.slice(8)}/${d.tong_ket.ngay.slice(5, 7)}`, () => moTongKet(d.tong_ket), "chinh"), nut("Báo cáo công việc", () => moBaoCao("ngay")), RIENG && nut("Dán tin nhắn", moDanTin)),
      thieu.length > 0 && h("div", { className: "nhom", style: "margin-top:14px" }, h("button", { type: "button", className: "dong muc-dong", onclick: lam(() => { loc = "theo"; return doi("viec"); }) }, h("span", { className: "o-hinh" }, hinh(HINH.so)), h("span", { className: "than" }, h("span", { className: "ten" }, `${thieu.length} việc chưa ghi kết quả`), h("span", { className: "phu" }, "Bấm để ghi và lưu lịch sử")), hinh("M9 5l7 7-7 7"))),
      RIENG && !APP && CAI && NHAC && !localStorage.getItem("nhac:de_sau") && (await NHAC.trangThaiNhac()).quyen === "chua_hoi" && h("div", { className: "bao", style: "margin-top:14px" }, h("p", {}, "Mây nhắc được anh cả khi đang đóng."), h("div", { className: "hang" }, nut("Bật nhắc", batNhac), nut("Để sau", async () => { localStorage.setItem("nhac:de_sau", "1"); await ve(); }))),
      s.nhac_sao_luu && h("div", { className: "bao", style: "margin-top:14px" }, h("p", {}, s.sao_luu ? "Đã hơn 7 ngày chưa sao lưu." : "Anh chưa có bản sao lưu nào."), h("div", { className: "hang" }, nut("Sao lưu ngay", saoLuu))),
      khoi("Ba việc quan trọng nhất", d.ba_viec.map(dongViec), "Chưa có việc nào. Anh nhập việc ở ô bên dưới."), khoi("Lịch hôm nay", d.lich.map(dongLich)),
      khoi("Mây cần anh xác nhận", rutGon("hom_xn", d.can_xac_nhan.map(dongXacNhan), 3)),
      khoi("Có vẻ đã xong", d.goi_y_xong.map((v) => h("div", { className: "dong" }, h("div", { className: "than" }, h("p", { className: "ten" }, v.tieu_de), h("p", { className: "phu" }, "Căn cứ: " + v.goi_y_xong),
        h("div", { className: "hang" }, nut("Đã xong", () => suaViec(v, { trang_thai: "hoan_thanh", bang_chung: v.goi_y_xong }), "chinh"), nut("Xem", () => moViec(v))))))),
      khoi("Cần anh trả lời", d.can_phan_hoi.map((t) => h("div", { className: "dong" }, h("div", { className: "than" }, h("p", { className: "ten" }, t.nguoi_gui), h("p", {}, t.chu), h("div", { className: "hang" }, nut("Đã trả lời", async () => { await api("da-tra-loi", { id: t.id }); await ve(); })))))),
      khoi(sep.length < d.sep_giao.length ? "Việc sếp giao khác" : "Sếp giao", sep.map(dongViec)), khoi("Đang chờ người khác", d.cho_nguoi_khac.map(dongViec)), khoi(nha.length < d.gia_dinh.length ? "Việc gia đình khác" : "Gia đình", nha.map(dongViec)),
      h("p", { className: "phu chan-trang" }, trangThaiNguon(s)),
    ];
  },
  async viec() {
    const [ds, thieu] = await Promise.all([lay("viec"), chuaGhi()]), mo = (v) => !daDong(v) && v.trang_thai !== "cho_xac_nhan", tid = new Set(thieu.map((v) => v.id));
    const L = { mo: ["Đang mở", mo], xn: ["Chờ xác nhận", (v) => v.trang_thai === "cho_xac_nhan"], qua: ["Quá hạn", (v) => mo(v) && v.qua_han], ...((tid.size || loc === "theo") && { theo: ["Chưa ghi kết quả", (v) => tid.has(v.id)] }), sep: ["Sếp giao", (v) => mo(v) && v.loai === "sep_giao"], cho: ["Chờ người khác", (v) => v.trang_thai === "cho_nguoi_khac"], mua: ["Cần mua", (v) => mo(v) && v.loai === "mua_sam"], xong: ["Đã đóng", daDong] };
    const khung = h("div", {}), veDs = () => {
      const tu = boDau(tim).split(" ").filter(Boolean), hien = ds.filter((v) => L[loc][1](v) && tu.every((x) => boDau([v.tieu_de, v.nguoi_giao, v.nguoi_lam, v.du_an, v.ten_linh_vuc, v.nguon, v.mo_ta].join(" ")).includes(x)));
      khung.replaceChildren(...[!hien.length ? h("div", { className: "nhom", style: "margin-top:14px" }, h("p", { className: "trong" }, tim ? `Không thấy việc nào có “${tim}” trong mục ${L[loc][0]}.` : loc === "mo" ? "Chưa có việc nào. Anh nhập việc ở ô bên dưới." : "Không có việc nào ở mục này."))
        : loc === "xn" || loc === "xong" ? h("div", { className: "nhom", style: "margin-top:14px" }, rutGon("viec_" + loc, hien.map(loc === "xn" ? dongXacNhan : dongViec), 40)) : loc === "theo" ? h("div", { className: "nhom", style: "margin-top:14px" }, hien.map((v) => h("div", { className: "dong" }, h("div", { className: "than" }, h("p", { className: "ten" }, v.tieu_de), h("p", { className: "phu" }, [v.du_an, ngay(v.han), nguonNgoai(v)].filter(Boolean).join(" · ")), h("div", { className: "hang" }, nut("Ghi kết quả", () => moGhi(v), "chinh"), nut("Xem", () => moViec(v))))))) : theoHan(hien).map(([ten, x]) => [h("h2", { className: ten === "Quá hạn" ? "do" : "" }, ten, h("span", { className: "dem" }, String(x.length))), h("div", { className: "nhom" }, rutGon("viec_" + loc + ten, x.map(dongViec), 40))])].flat(9));
    };
    veDs();
    return [h("h1", {}, "Công việc"), ds.length > 0 && h("input", { type: "search", className: "tim", value: tim, placeholder: "Tìm việc, người, dự án", "aria-label": "Tìm trong công việc", enterKeyHint: "search", oninput: (e) => { tim = e.target.value.trim(); veDs(); }, onkeydown: (e) => { if (e.key === "Enter") e.target.blur(); } }),
      h("div", { className: "chon cuon", role: "group", "aria-label": "Lọc việc" }, Object.entries(L).map(([k, [t, f]]) => [k, t, ds.filter(f).length]).filter(([k, , n]) => n || k === "mo" || k === loc).map(([k, t, n]) => h("button", { type: "button", "aria-pressed": String(k === loc), onclick: lam(() => { loc = k; return ve(); }) }, `${t} ${n}`))), khung];
  },
  async may() {
    const moi = new Map(thoai.some((t) => t.viec?.length) ? (await lay("viec")).map((v) => [v.id, v]) : []); // lấy lại trạng thái mới nhất của việc trong hội thoại
    const ai = RIENG && May.ai ? (await May.ai())?.bat : false;
    return [h("h1", {}, "Mây AI"), !thoai.length && [h("p", { className: "phu" }, ai ? "Câu hỏi do AI trên máy tính của anh trả lời, chỉ từ dữ liệu của Mây. Máy tính cần bật và mở Mây. Anh bấm một câu mẫu rồi sửa lại:" : "Mây đang trả lời theo quy tắc, chưa dùng AI. Anh bấm một câu mẫu rồi sửa lại:"),
        h("div", { className: "chon" }, [...(ai ? ["dự án Cao tốc đang tới đâu", "tuần này tôi cần làm gì trước"] : []), "chiều mai gửi hồ sơ dự án A", "chi 45k cà phê", "họp giao ban 9h sáng mai", "ghi nhớ: ", "đang chờ ai", "tìm hồ sơ"].map((c) => h("button", { type: "button", onclick: () => { $("o").value = c; $("o").focus(); } }, c.trim())))],
      RIENG && h("div", { className: "hang" }, nut("Dán tin nhắn để Mây đọc", moDanTin)),
      h("div", { role: "log", "aria-live": "polite", style: "margin-top:12px" }, thoai.map((t) => h("div", {}, h("p", { className: "loi-noi" + (t.toi ? " toi" : "") }, t.chu), t.phu && h("p", { className: "phu" }, t.phu), t.viec?.length ? h("div", { className: "nhom" }, t.viec.map((v) => dongViec(moi.get(v.id) || v))) : null, t.ghi_nho?.map((g) => h("p", { className: "loi-noi" }, g.chu)), t.goc && h("div", { className: "hang" }, nut("Lưu thành việc", async () => { const r = await api("noi", { chu: t.goc, la_viec: true }); delete t.goc; thoai.push({ chu: r.tra_loi, viec: r.viec }); await ve(); scrollTo(0, document.body.scrollHeight); })))))];
  },
  async lich() {
    const d = await lay("lich"), hom = ngaySo(0), m = new Map(), them = (k, x, v) => { const c = m.get(k) || []; c.push([v, x]); m.set(k, c); };
    for (const x of d.su_kien) them(x.bat_dau.slice(0, 10), dongLich(x), x.bat_dau.slice(11, 16));
    for (const v of d.viec) them(v.han.slice(0, 10) < hom ? "tre" : v.han.slice(0, 10), dongViec(v), v.han.slice(11, 16) || "99");
    const thu = (new Date().getDay() + 6) % 7, dau = tuan * 7 - thu, ngays = [...Array(7)].map((_, i) => ngaySo(dau + i)), xep = (k) => m.get(k).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, x]) => x);
    const khoa = chonNgay ? [chonNgay] : [...m.keys()].filter((k) => k !== "tre" && (!tuan || (k >= ngays[0] && k <= ngays[6]))).sort(), sang = (n) => lam(() => { tuan = Math.max(0, tuan + n); chonNgay = ""; return ve(); });
    return [h("div", { className: "dau-trang" }, h("h1", {}, "Lịch"), RIENG && nut("Thêm lịch", () => moLich({ id: 0, tieu_de: "", bat_dau: `${chonNgay || hom}T09:00` }))),
      h("div", { className: "nhom tuan" }, h("div", { className: "tuan-dau" }, h("button", { type: "button", "aria-label": "Tuần trước", disabled: !tuan, onclick: sang(-1) }, hinh("M15 5l-7 7 7 7")), h("span", {}, tuan === 0 ? "Tuần này" : tuan === 1 ? "Tuần sau" : `${ngays[0].slice(8)}/${ngays[0].slice(5, 7)} đến ${ngays[6].slice(8)}/${ngays[6].slice(5, 7)}`), h("button", { type: "button", "aria-label": "Tuần tiếp theo", onclick: sang(1) }, hinh("M9 5l7 7-7 7"))),
        h("div", { className: "bay" }, ngays.map((k, i) => h("button", { type: "button", className: k === hom ? "nay" : "", "aria-pressed": String(k === chonNgay), "aria-label": `${ngay(k)}, ${m.get(k)?.length || 0} mục`, onclick: lam(() => { chonNgay = chonNgay === k ? "" : k; return ve(); }) }, h("small", {}, ["T2", "T3", "T4", "T5", "T6", "T7", "CN"][i]), h("b", {}, String(+k.slice(8))), h("i", { className: m.has(k) ? "co" : "" }))))),
      !chonNgay && !tuan && m.has("tre") && khoi("Quá hạn", rutGon("lich_tre", xep("tre"), 3)),
      khoa.map((k) => khoi(ngay(k), m.has(k) ? xep(k) : [], "Ngày này chưa có lịch hay việc đến hạn.")),
      !khoa.length && !(m.has("tre") && !tuan) && h("p", { className: "trong" }, tuan ? "Tuần này chưa có lịch hay việc đến hạn." : "Chưa có lịch hay việc có hạn. Anh nhập “họp thẩm định 9h ngày mai” ở ô bên dưới.")];
  },
  async ca() {
    const d = await lay("ca-nhan"), s = d.he_thong; TOI = s.ten_toi; const tien = (n) => n.toLocaleString("vi-VN") + " đ";
    const thang = new Date().toLocaleDateString("sv").slice(0, 7), cong = (c) => d.giao_dich.filter((g) => g.chieu === c && ["da_xac_nhan", "da_phat_sinh"].includes(g.trang_thai) && g.luc.startsWith(thang)).reduce((a, g) => a + g.so_tien, 0), cho = d.giao_dich.filter((g) => g.trang_thai === "cho_xac_nhan").length;
    const n = new Date(), hom = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
    const nhac = RIENG && NHAC && (APP || CAI) ? await NHAC.trangThaiNhac() : null, hop = RIENG && May.hop ? await May.hop() : null, so = RIENG && May.hop ? ((XL = await May.danhMuc()), await api("so")) : [];
    // Mỗi mục là [tên, tóm tắt hiện ở trang chính, nội dung khi mở].
    const M = {
      tien: ["Thu chi", cho ? `${cho} khoản chờ xác nhận` : `Tháng này chi ${tien(cong("chi"))}`, () => [h("h2", {}, "Thu chi tháng này"), h("p", {}, `Chi ${tien(cong("chi"))}, thu ${tien(cong("thu"))}`), h("p", { className: "phu" }, cho ? `Chưa cộng ${cho} khoản chờ anh xác nhận.` : "Chỉ tính khoản đã phát sinh hoặc đã xác nhận."),
      h("div", { className: "nhom", style: "margin-top:8px" }, d.giao_dich.length ? rutGon("tien", d.giao_dich.map((g) => h("div", { className: "dong" }, h("div", { className: "than" }, h("p", { className: "ten" }, (g.chieu === "thu" ? "Thu " : "Chi ") + tien(g.so_tien)), h("p", { className: "phu" }, g.noi_dung),
        h("div", { className: "hang" }, g.trang_thai === "cho_xac_nhan" ? nut("Xác nhận", async () => { await api("giao-dich", { id: g.id, trang_thai: "da_xac_nhan" }); await ve(); }, "chinh") : h("select", { "aria-label": "Trạng thái khoản tiền", style: "width:auto", onchange: lam(async (e) => { await api("giao-dich", { id: g.id, trang_thai: e.target.value }); await ve(); }) }, Object.entries(TIEN).map(([k, t]) => h("option", { value: k, selected: k === g.trang_thai }, t))),
          nut("Xóa", () => hoiXoa("khoản này", "giao-dich/xoa", g.id), "do")))))) : h("p", { className: "trong" }, "Nhập “chi 45k cà phê” để ghi khoản đầu tiên."))]],
      nhac: ["Nhắc việc", s.tam_dung ? "Đang tạm dừng" : nhac && nhac.quyen !== "bat" ? "Chưa bật thông báo" : [s.gio_sang, s.gio_tong_ket].filter(Boolean).join(" và "), async () => [h("div", { className: "nhom" }, RIENG && (NHAC && (APP || CAI) ? await dongNhac() : h("div", { className: "dong" }, h("div", { className: "than" }, h("p", {}, `Khi Mây đóng, iPhone không cho Mây tự nhắc. Thêm lịch lặp hằng ngày để ứng dụng Lịch nhắc anh lúc ${s.gio_tong_ket}.`), h("div", { className: "hang" }, nut("Thêm nhắc tổng kết", () => giaoTep("nhac_tong_ket.ics", May.taoIcs({ uid: "may-tong-ket", han: `${hom}T${s.gio_tong_ket}`, ten: "Mở Mây để tổng kết ngày", hang_ngay: true }), "text/calendar")))))),
                s.gio_sang && h("div", { className: "dong", style: "align-items:center" }, h("span", { className: "than" }, "Báo việc cần làm lúc"), h("input", { type: "time", value: s.gio_sang, "aria-label": "Báo việc cần làm lúc", style: "width:auto", onchange: lam(async (e) => { await api("cau-hinh", { gio_sang: e.target.value }); noi("Đã lưu giờ báo buổi sáng"); }) })),
        h("div", { className: "dong", style: "align-items:center" }, h("span", { className: "than" }, "Báo cáo công việc lúc"), h("input", { type: "time", value: s.gio_tong_ket, "aria-label": "Báo cáo công việc lúc", style: "width:auto", onchange: lam(async (e) => { await api("cau-hinh", { gio_tong_ket: e.target.value }); noi("Đã lưu giờ báo cáo"); }) })),
        h("div", { className: "dong", style: "align-items:center" }, h("span", { className: "than" }, s.tam_dung ? "Việc tự động đang tạm dừng" : "Việc tự động đang chạy"), nut(s.tam_dung ? "Chạy tiếp" : "Tạm dừng", async () => { await api("cau-hinh", { tam_dung: !s.tam_dung }); await ve(); })))]],
      may: (RIENG ? May.hop : !s.mau) && [RIENG ? "Kết nối máy tính" : "Gửi sang iPhone", RIENG ? (hop ? "Đang nhận từ Zalo, Outlook, Teams" : "Chưa ghép") : s.iphone ? "Đang gửi" : "Chưa gửi", async () => [h("div", { className: "nhom" }, RIENG ? await dongHop_() : h("div", { className: "dong" }, h("div", { className: "than" }, h("p", {}, "Gửi việc sang Mây trên iPhone"), h("p", { className: "phu" }, s.iphone ? "Lần gửi gần nhất: " + ngay(s.iphone.slice(0, 16)) : "Chỉ gửi tên việc, người giao, hạn, nguồn, đã mã hóa. Bắt đầu gửi khi anh hiện mã ghép."), h("div", { className: "hang" }, nut("Hiện mã ghép iPhone", async () => { const { ma } = await api("ma-ghep", {}); mo("Mã ghép iPhone", h("p", {}, "Trên iPhone, mở Mây, vào Cá nhân, nhập mã này rồi bấm Ghép. Không gửi mã cho người khác."), h("p", { style: "font:600 22px/1.7 ui-monospace,Consolas,monospace;margin:14px 0" }, ma)); })))))]],
      so: RIENG && XL && ["Lịch sử dự án", so.some((x) => x.tt === "loi") ? "Có dòng chưa ghi được" : so.length ? `${so.length} dòng đã lưu` : "Chưa có dòng nào", () => [h("p", { className: "phu" }, "Các kết quả anh đã lưu. Dòng có hạng mục được máy tính ghi vào file Excel theo dõi dự án."), khoi("Lịch sử dự án", rutGon("so", so.map((x) => dongSo(x, true)), 20), "Mở một việc rồi bấm Ghi kết quả để có dòng đầu tiên.")]],
      luu: RIENG && ["Sao lưu và khôi phục", s.sao_luu ? "Gần nhất: " + ngay(s.sao_luu.slice(0, 10)) : "Chưa có bản sao lưu", () => [h("div", { className: "nhom" }, h("div", { className: "dong" }, h("div", { className: "than" }, h("p", {}, "Lưu một tệp vào ứng dụng Tệp hoặc iCloud Drive. Ai có tệp này đều đọc được nội dung."), h("div", { className: "hang" }, nut("Sao lưu", saoLuu), nut("Khôi phục", chonKhoiPhuc)))))]],
      nguoi: ["Người liên hệ", `${d.danh_ba.length} người`, () => [khoi("Người liên hệ", rutGon("danh_ba", d.danh_ba.map((n) => h("div", { className: "dong", style: "align-items:center" }, h("span", { className: "than ten" }, n.ten), h("select", { "aria-label": "Vai trò của " + n.ten, style: "width:auto", onchange: lam(async (e) => { await api("danh-ba", { ten: n.ten, vai_tro: e.target.value }); await ve(); }) }, Object.entries(VT).map(([k, t]) => h("option", { value: k, selected: k === n.vai_tro }, t))))))) || h("p", { className: "trong" }, "Người gửi tin cho anh sẽ hiện ở đây để anh chọn vai trò.")]],
      nho: ["Bộ nhớ của Mây", `${d.ghi_nho.length} ghi nhớ`, () => [khoi("Bộ nhớ của Mây", rutGon("ghi_nho", d.ghi_nho.map((g) => h("div", { className: "dong", style: "align-items:center" }, h("div", { className: "than" }, h("p", {}, g.chu), h("p", { className: "phu" }, `${g.nguon}, ${ngay(g.luc.slice(0, 10))}`)), nut("Quên", () => hoiXoa("ghi nhớ này", "ghi-nho/xoa", g.id), "do")))), "Nhập “ghi nhớ: …” để Mây nhớ lâu dài.")]],
      he: ["Hệ thống", "Phiên bản " + s.ban, () => [h("div", { className: "nhom" }, RIENG && h("form", { className: "dong", style: "align-items:end", onsubmit: lam(async (e) => { await api("dat-ten", { ten: e.target.ten.value }); await ve(); }) }, h("label", { className: "than", style: "margin:0" }, "Tên của anh", h("input", { name: "ten", value: s.ten_toi, maxLength: 40, required: true })), h("button", { className: "nut" }, "Đổi")),
        h("div", { className: "dong" }, h("div", { className: "than phu" }, h("p", {}, trangThaiNguon(s)), h("p", {}, `Đã tiếp nhận ${s.so_tin} tin`), h("p", {}, s.sao_luu ? "Sao lưu gần nhất: " + ngay(s.sao_luu.slice(0, 16)) : s.mau ? "Bản dữ liệu giả không sao lưu" : "Chưa có bản sao lưu"), h("p", {}, "Phiên bản " + s.ban))))]],
    };
    if (muc && M[muc]) return [h("button", { type: "button", className: "lui", onclick: lam(() => { muc = ""; return ve(); }) }, hinh("M15 5l-7 7 7 7"), "Cá nhân"), h("h1", {}, M[muc][0]), h("div", { className: "muc" }, await M[muc][2]())];
    const dong = (k) => M[k] && h("button", { type: "button", className: "dong muc-dong", onclick: lam(async () => { muc = k; await ve(); scrollTo(0, 0); }) }, h("span", { className: "o-hinh" }, hinh(HINH[k])), h("span", { className: "than" }, h("span", { className: "ten" }, M[k][0]), h("span", { className: "phu" }, M[k][1])), hinh("M9 5l7 7-7 7"));
    return [h("h1", {}, "Cá nhân"), TOI && h("p", { className: "phu" }, "Mây của anh " + TOI), h("div", { className: "nhom", style: "margin-top:16px" }, dong("tien"), dong("nguoi"), dong("nho"), dong("so")), h("div", { className: "nhom", style: "margin-top:16px" }, dong("nhac"), dong("may"), dong("luu"), dong("he"))];
  },
};
const dongLich = (s) => RIENG ? h("button", { className: "dong", type: "button", style: "align-items:center", onclick: lam(() => moLich(s)) }, h("span", { className: "nhan" }, s.bat_dau.slice(11, 16)), h("span", { className: "than ten" }, s.tieu_de)) : h("div", { className: "dong", style: "align-items:center" }, h("span", { className: "nhan" }, s.bat_dau.slice(11, 16)), h("span", { className: "than ten" }, s.tieu_de), nut("Xóa", () => hoiXoa("lịch này", "lich/xoa", s.id), "do"));

// Tiêu đề nhận con trỏ để bàn phím điện thoại không tự bật lên khi mở hộp.
function mo(ten, ...con) {
  const t = h("h1", { tabIndex: -1, autofocus: true }, ten);
  $("hop").replaceChildren(h("div", { className: "dau" }, t, h("button", { type: "button", "aria-label": "Đóng", onclick: () => hoiDong() }, hinh("M6 6l12 12M18 6L6 18"))), ...con.flat(9).filter(Boolean));
  if (!$("hop").open) $("hop").showModal(); t.focus({ preventScroll: true }); $("hop").scrollTop = 0; ban = false; $("hop").querySelectorAll("textarea.tu").forEach(gian);
}
const gian = (e) => { e.style.height = "auto"; e.style.height = e.scrollHeight + 2 + "px"; };
const oTen = (v) => h("textarea", { className: "tu", rows: 1, value: v, required: true, maxLength: 200, enterKeyHint: "done", oninput: (e) => gian(e.target), onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); e.target.blur(); } } });
const mot = (e) => e.value.replace(/\s+/g, " ").trim();
function hoiDong() { if (!ban) return dongHop(); baoLoi("Anh có phần chưa lưu. Đóng lần nữa để bỏ."); ban = false; }
$("hop").addEventListener("input", () => { ban = true; });
$("hop").addEventListener("cancel", (e) => { e.preventDefault(); hoiDong(); });
$("hop").addEventListener("click", (e) => { if (e.target === $("hop") && e.clientY < $("hop").getBoundingClientRect().top) hoiDong(); });
const dongHop = () => $("hop").close();
function hoiXoa(ten, duong, id) { mo(`Xóa ${ten}?`, h("p", { className: "phu" }, "Xóa rồi không lấy lại được trên màn hình này."), h("div", { className: "hang" }, nut("Xóa", async () => { await api(duong, { id }); dongHop(); await ve(); noi("Đã xóa"); }, "do"), nut("Giữ lại", dongHop))); }
const nhacLich = (ma, uid, han, ten) => nut("Nhắc bằng Lịch iPhone", () => giaoTep(`nhac_${ma}.ics`, May.taoIcs({ uid, han, ten }), "text/calendar"));
function moLich(s) {
  const t = oTen(s.tieu_de), n = h("input", { type: "date", required: true, value: s.bat_dau.slice(0, 10) }), g = h("input", { type: "time", required: true, value: s.bat_dau.slice(11, 16) });
  mo(s.id ? "Lịch" : "Thêm lịch", h("form", { onsubmit: lam(async () => { await api(s.id ? "lich/sua" : "lich/them", { id: s.id, tieu_de: mot(t), bat_dau: `${n.value}T${g.value}` }); dongHop(); await ve(); noi("Đã lưu"); }) }, h("label", {}, "Nội dung", t), h("div", { className: "doi" }, h("label", {}, "Ngày", n), h("label", {}, "Giờ", g)),
    h("div", { className: "chan" }, h("button", { className: "nut chinh" }, "Lưu"), s.id > 0 && nhacLich("lich_" + s.id, "may-lich-" + s.id, s.bat_dau, s.tieu_de), s.id > 0 && nut("Xóa", () => hoiXoa("lịch này", "lich/xoa", s.id), "do"))));
}

// ---------- Ghi kết quả và lịch sử dự án ----------
async function chuaGhi() {
  if (!RIENG || !May.danhMuc) return [];
  XL = await May.danhMuc(); if (!XL) return [];
  const da = new Set((await api("so")).filter((x) => x.luc.slice(0, 10) === ngaySo(0)).map((x) => x.nhiem_vu_id));
  return (await api("viec")).filter((v) => !daDong(v) && !["cho_xac_nhan", "tam_hoan"].includes(v.trang_thai) && !da.has(v.id));
}
const TTS = { cho: "Đang chờ máy tính nhận", mo: "Máy tính đã nhận, chờ file Excel đóng lại để ghi", xong: "Đã ghi vào Excel", loi: "Chưa ghi được", rieng: "Chỉ lưu trong Mây" };
const dongSo = (x, tenViec) => h("div", { className: "dong" }, h("div", { className: "than" }, h("p", {}, h("b", {}, `${x.ngay.slice(8)}/${x.ngay.slice(5, 7)} `), x.noi_dung), h("p", { className: "phu" }, [tenViec && x.viec, x.du_an, x.ten_muc].filter(Boolean).join(" · ")), h("p", { className: "phu" }, h("span", { className: "nhan" + (x.tt === "loi" ? " do" : x.tt === "xong" ? "" : " vang") }, x.tt === "xong" ? "Xong" : x.tt === "loi" ? "Lỗi" : x.tt === "rieng" ? "Riêng" : "Chờ"), x.loi || TTS[x.tt]),
  ["loi", "rieng"].includes(x.tt) && XL?.length > 0 && h("div", { className: "hang" }, nut("Chọn hạng mục", () => mo("Chọn hạng mục trong Excel", chonMuc(x.viec + " " + x.noi_dung, x.muc, (g) => ghiMuc(() => api("so/doi", { id: x.id, ...g, giu: true }))))))));
// Đoán dự án theo các chữ hiếm trùng nhau; không chắc thì để anh chọn.
const TU_BO = new Set("khu ho so cua va cho gui theo cac du an cong viec bao cao thiet ke xay dung dan cu duong so ban lich su trao doi thong tin tong hop kiem tra yeu cau".split(" "));
function doan(chu, ds) {
  const tu = (x) => new Set(boDau(x).split(/[^a-z0-9+]+/).filter((t) => t && !TU_BO.has(t))), a = tu(chu), b = ds.map(tu), dem = {}; for (const x of b) for (const t of x) dem[t] = (dem[t] || 0) + 1;
  const d = b.map((x) => { const t = [...x].filter((y) => a.has(y)); return t.length < 2 && !(t.length && x.size === 1) ? 0 : t.reduce((s, y) => s + 1 / dem[y], 0) + t.length; }), m = Math.max(0, ...d);
  return m > 0 && d.filter((x) => x === m).length === 1 ? d.indexOf(m) : -1;
}
// Chọn dự án thì các hạng mục hiện sẵn, chạm một hạng mục là ghi luôn.
function chonMuc(chu, ma, ghi) {
  const da = [...new Set(XL.map((x) => x[1]))], cu = XL.find((x) => x[0] === ma), i = cu ? da.indexOf(cu[1]) : doan(chu, da), op = (v, t, s) => h("option", { value: v, selected: s }, t);
  const p = h("select", { onchange: () => nap() }, op("", "Chưa chọn", i < 0), da.map((t, j) => op(String(j), t, i === j))), ds = h("div", { className: "nhom", role: "group", "aria-label": "Hạng mục" }), nhan = h("p", { className: "phu", style: "margin-top:12px" }); let dang = false;
  const cham = (x) => lam(async () => { if (dang) return; dang = true; try { await ghi({ muc: x[0], du_an: x[1], ten_muc: x[2] }); } finally { dang = false; } });
  function nap() {
    const m = XL.filter((x) => p.value !== "" && x[1] === da[p.value]).sort((a, b) => (b[0] === ma) - (a[0] === ma));
    nhan.textContent = m.length ? "Chạm một hạng mục để ghi vào Excel" : "Chọn dự án để hiện các hạng mục"; ds.hidden = !m.length;
    ds.replaceChildren(...m.map((x) => h("button", { type: "button", className: "dong", onclick: cham(x) }, h("span", { className: "than" }, x[2]), x[0] === ma && h("span", { className: "nhan" }, "Lần trước"))));
  }
  nap(); return [h("label", {}, "Dự án trong file Excel", p), nhan, ds];
}
async function ghiMuc(luu, lamLai) {
  const x = await luu(); dongHop(); await ve();
  noi("Đã lưu, máy tính sẽ ghi vào Excel", ["Hoàn tác", async () => { await api("so/hoan", { id: x.id }); await ve(); lamLai?.(); noi("Đã hoàn tác, chưa ghi vào Excel"); }]);
  setTimeout(() => May.guiSo().then(ve0, () => noi("Đã lưu, Mây sẽ gửi về máy tính khi kết nối được")), 8200);
}
const ve0 = () => { if (!$("o").value && !document.querySelector("dialog[open], main :is(input, textarea, select):focus")) return ve(); };
const DAI_NHAT = 60; // giây
// Ghi âm rồi để máy tính của anh đọc thành chữ, chính xác hơn bộ nghe của iPhone. dung(true): anh bấm dừng để đọc; dung(): bỏ đoạn đang ghi.
async function ghiAm(o, hien) {
  let mic, may, dem, bo = false, dungSom = false; const manh = [], tat = () => { clearInterval(dem); mic?.getTracks().forEach((x) => x.stop()); };
  const het = (kieu, chu = "") => { tat(); if (dangNghe !== n) return; dangNghe = null; hien(kieu, chu); };
  const n = dangNghe = { o, dung(doc) { if (doc && may?.state === "recording") return may.stop(); if (doc && !may) { dungSom = true; return; } bo = true; het("xong"); if (may?.state === "recording") may.stop(); } };
  hien("nghe", "Đang mở micro…");
  try { mic = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) { return het("xong", e.name === "NotAllowedError" ? "iPhone chưa cho Mây dùng micro. Anh vào Cài đặt, Quyền riêng tư, Micro để bật." : "Không mở được micro, anh thử lại."); }
  if (bo || dungSom) return het("xong");
  const kieu = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"].find((x) => MediaRecorder.isTypeSupported(x));
  try { may = new MediaRecorder(mic, { ...(kieu && { mimeType: kieu }), audioBitsPerSecond: 48000 }); } catch { return het("xong", "Không ghi âm được trên máy này."); }
  const dau = Date.now(), nhip = () => { const s = Math.floor((Date.now() - dau) / 1000); if (s >= DAI_NHAT) return may.state === "recording" && may.stop(); if (dangNghe === n) hien("nghe", `Đang ghi ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}, bấm lần nữa để dừng`); };
  may.ondataavailable = (e) => { if (e.data.size) manh.push(e.data); };
  may.onerror = () => { bo = true; het("xong", "Ghi âm bị ngắt, anh thử lại."); };
  may.onstop = async () => {
    tat(); if (bo || dangNghe !== n) return;
    if (Date.now() - dau < 500 || !manh.length) return het("xong", "Chưa nghe được, anh bấm lại.");
    hien("doc", "Máy tính đang đọc thành chữ…");
    try {
      const chu = (await May.docTieng(new Blob(manh, { type: may.mimeType }), () => bo)).trim(); if (bo || dangNghe !== n) return;
      if (!chu) return het("xong", "Chưa nghe được, anh bấm lại.");
      o.value = [o.value.trim(), chu].filter(Boolean).join(" ").slice(0, o.maxLength > 0 ? o.maxLength : undefined);
      if (o.tagName === "TEXTAREA") { gian(o); ban = true; } else o.scrollLeft = o.scrollWidth;
      het("xong");
    } catch (e) { if (bo) return; if (e.tat) mayTat = true; het("xong", e.tat ? e.message + " Anh bấm lại để dùng bộ nghe của iPhone." : e.message); }
  };
  may.start(); nhip(); dem = setInterval(nhip, 500);
}
// Khi chưa ghép máy tính hoặc máy tính tắt: dùng bộ nhận giọng nói của trình duyệt. App cài từ Safari có thể bị iPhone chặn hoặc im lặng không trả chữ, khi đó chỉ anh dùng micro trên bàn phím.
const CHO_NHAP = $("o").placeholder;
let dangNghe = null, hongNghe = 0, mayTat = false;
const NHAC_PHIM = "Anh chạm vào ô nhập, bấm micro trên bàn phím iPhone rồi đọc.";
// hien(trạng thái, chữ): "nghe" khi bắt đầu, "xong" khi kết thúc, "phim" khi phải dùng bàn phím.
async function nghe(o, hien) {
  if (dangNghe) { const cu = dangNghe; cu.dung(true); if (cu.o === o) return; }
  if (window.MediaRecorder && navigator.mediaDevices?.getUserMedia && window.May?.docTieng && !mayTat) {
    const n = dangNghe = { o, dung() { if (dangNghe === n) dangNghe = null; } }; // giữ chỗ, để chạm hai lần không mở hai micro
    const co = await May.hop().catch(() => null); if (dangNghe !== n) return; dangNghe = null;
    if (co) return ghiAm(o, hien);
  }
  mayTat = false; // máy tính tắt thì lượt này dùng bộ nghe của iPhone, lượt sau thử lại máy tính
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR || hongNghe > 1) { o.focus(); return hien("phim", NHAC_PHIM); }
  const dau = o.value.trim(), x = new SR(); let co = false, hen;
  const het = (kieu, chu = "") => { if (dangNghe !== n) return; dangNghe = null; clearTimeout(hen); x.onresult = x.onerror = x.onend = () => {}; hien(kieu, chu); };
  const n = dangNghe = { o, dung: () => { het("xong"); try { x.stop(); } catch {} } };
  x.lang = "vi-VN"; x.interimResults = true; x.continuous = false;
  x.onresult = (e) => { co = true; hongNghe = 0; clearTimeout(hen); o.value = [dau, [...e.results].map((k) => k[0].transcript.trim()).join(" ")].filter(Boolean).join(" ").slice(0, o.maxLength > 0 ? o.maxLength : undefined); if (o.tagName === "TEXTAREA") { gian(o); ban = true; } else o.scrollLeft = o.scrollWidth; };
  x.onerror = (e) => { if (["service-not-allowed", "not-allowed", "language-not-supported", "audio-capture"].includes(e.error)) { hongNghe = 2; o.focus(); het("phim", NHAC_PHIM); } else if (!co) het("xong", "Chưa nghe được, anh bấm lại."); };
  x.onend = () => het("xong", co ? "" : "Chưa nghe được, anh bấm lại.");
  hen = setTimeout(() => { hongNghe++; het("phim", "iPhone chưa trả chữ. " + NHAC_PHIM); try { x.stop(); } catch {} }, 8000);
  hien("nghe", "Mây đang nghe…"); try { x.start(); } catch { hongNghe = 2; het("phim", NHAC_PHIM); }
}
function nutDoc(o) {
  const chi = h("p", { className: "phu", role: "status" }), b = h("button", { type: "button", className: "nut", onclick: () => nghe(o, (k, chu) => { chi.textContent = chu; b.textContent = k === "nghe" ? "Dừng đọc" : k === "doc" ? "Bỏ đoạn này" : "Đọc để ghi"; b.classList.toggle("do", k === "nghe"); }) }, "Đọc để ghi");
  return h("div", { style: "margin-top:8px" }, b, chi);
}
function moGhi(v, xong = false, nhap = null) {
  const o = h("textarea", { className: "tu", rows: 3, maxLength: 3000, required: true, placeholder: "Ví dụ: Đã gửi mail, tư vấn hẹn trả hồ sơ ngày 25/12", oninput: (e) => gian(e.target) }), n = h("input", { type: "date", value: nhap?.ngay ?? ngaySo(0), max: ngaySo(0), required: true });
  if (nhap) o.value = nhap.noi_dung;
  let tt = nhap?.tt ?? (xong ? "hoan_thanh" : v.trang_thai === "cho_nguoi_khac" ? "cho_nguoi_khac" : "dang_lam");
  const nhom = h("div", { className: "chon", role: "group", "aria-label": "Tình trạng" }, [["dang_lam", "Còn làm tiếp"], ["cho_nguoi_khac", "Chờ người khác"], ["hoan_thanh", "Đã xong"]].map(([k, t]) => h("button", { type: "button", "aria-pressed": String(k === tt), onclick: (e) => { tt = k; ban = true; for (const x of nhom.children) x.setAttribute("aria-pressed", String(x === e.target)); } }, t)));
  const gui = (g) => { if (!o.value.trim()) { o.focus(); throw new Error("Anh nói hoặc nhập kết quả trước khi lưu"); } return api("so/ghi", { id: v.id, noi_dung: o.value, ngay: n.value, trang_thai: tt, ...g }); };
  const c = XL?.length ? chonMuc([v.du_an, v.tieu_de, v.mo_ta].join(" "), v.muc_excel, (g) => { const cu = { noi_dung: o.value, ngay: n.value, tt }; return ghiMuc(() => gui({ ...g, giu: true }), () => moGhi(v, xong, cu)); }) : null;
  mo("Ghi kết quả", h("form", { onsubmit: lam(async () => { await gui({}); dongHop(); await ve(); noi("Đã lưu trong Mây, không ghi vào Excel"); }) },
    h("p", { className: "ten" }, v.tieu_de), h("label", {}, "Kết quả hoặc tình hình", o), nutDoc(o), nhom, h("label", {}, "Ngày ghi", n), c ?? h("p", { className: "phu", style: "margin-top:12px" }, "Máy tính chưa gửi danh mục dự án, nên dòng này chỉ lưu trong Mây."),
    h("div", { className: "chan" }, h("button", { className: "nut" + (c ? "" : " chinh") }, c ? "Chỉ lưu trong Mây" : "Lưu lịch sử"), xong && nut("Xong, không ghi", () => suaViec(v, { trang_thai: "hoan_thanh", bang_chung: "Anh xác nhận" })))));
}

async function moViec(v) {
  const ls = await api(`viec/${v.id}/lich-su`).catch(() => []), o = {}, so = RIENG && XL ? (await api("so")).filter((x) => x.nhiem_vu_id === v.id) : [];
  const f = (k, the) => { o[k] = the; return the; }, chon = (k, ds) => f(k, h("select", {}, Object.entries(ds).map(([a, b]) => h("option", { value: a, selected: String(a) === String(v[k]) }, b))));
  const doc = (k, x) => k === "trang_thai" ? TT[x] || x : k === "han" ? ngay(x) : k === "linh_vuc" ? LV[x] || x : x || "trống";
  const luu = async (them = {}) => {
    const g = { tieu_de: mot(o.tieu_de), trang_thai: o.trang_thai.value, linh_vuc: o.linh_vuc.value, quan_trong: +o.quan_trong.value, nguoi_lam: o.nguoi_lam.value.trim() || TOI, mo_ta: o.mo_ta.value, han: o.ngay.value ? o.ngay.value + (o.gio.value ? "T" + o.gio.value : "") : null, ...them };
    await suaViec(v, Object.fromEntries(Object.entries(g).filter(([k, x]) => x !== v[k])));
  };
  const sau = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv"); }, dat = (chu, x) => h("button", { type: "button", onclick: () => { o.ngay.value = x; if (!x) o.gio.value = ""; ban = true; } }, chu);
  mo("Chi tiết việc", h("form", { onsubmit: lam(() => luu()) }, h("p", { className: "phu" }, `${v.ma} · ${v.nguon}`),
    h("label", {}, "Việc", f("tieu_de", oTen(v.tieu_de))),
    h("div", { className: "doi" }, h("label", {}, "Hạn", f("ngay", h("input", { type: "date", value: (v.han || "").slice(0, 10) }))), h("label", {}, "Giờ (nếu có)", f("gio", h("input", { type: "time", value: (v.han || "").slice(11, 16) }))),
      h("div", { className: "chon ngay" }, dat("Hôm nay", sau(0)), dat("Ngày mai", sau(1)), dat("Thứ Hai tới", sau((8 - new Date().getDay()) % 7 || 7)), dat("Bỏ hạn", "")),
      h("label", {}, "Trạng thái", chon("trang_thai", TT)), h("label", {}, "Lĩnh vực", chon("linh_vuc", LV)), h("label", {}, "Quan trọng", chon("quan_trong", { 1: "Thấp", 2: "Vừa", 3: "Cao" })), h("label", {}, "Người làm", f("nguoi_lam", h("input", { value: v.nguoi_lam })))),
    v.han_goc && h("p", { className: "phu", style: "margin-top:8px" }, `Hạn lấy từ câu: “${v.han_goc}”`), v.lich_nhac && h("p", { className: "phu" }, "Nhắc: " + v.lich_nhac), v.buoc_tiep && h("p", { className: "phu" }, "Bước tiếp: " + v.buoc_tiep),
    h("label", {}, "Ghi chú", f("mo_ta", h("textarea", { rows: 3, value: v.mo_ta }))), nutDoc(o.mo_ta),
    khoi("Kết quả đã ghi", so.slice(0, 10).map((x) => dongSo(x))),
    h("details", {}, h("summary", {}, "Lịch sử thay đổi"), h("div", {}, ls.map((l) => h("p", { className: "phu" }, `${l.luc.slice(8, 10)}/${l.luc.slice(5, 7)} ${l.luc.slice(11, 16)} · ${TRUONG[l.truong] || l.truong}` + (["tao", "cam_ket", "nhac_lai"].includes(l.truong) ? "" : `: ${doc(l.truong, l.cu)} thành ${doc(l.truong, l.moi)}`) + ` (${l.nguon})`)))),
    h("div", { className: "chan" }, h("button", { className: "nut chinh" }, "Lưu"), RIENG && XL && v.trang_thai !== "cho_xac_nhan" && nut("Ghi kết quả", () => moGhi(v)), nguonNgoai(v) && !daDong(v) && nut("Không phải việc", () => suaViec(v, { trang_thai: "da_huy" })), v.trang_thai !== "hoan_thanh" && nut("Đã xong", () => luu({ trang_thai: "hoan_thanh", bang_chung: "Anh xác nhận" })), RIENG && !(NHAC && (APP || CAI)) && v.han && nhacLich(v.ma, `may-${v.ma}-${v.id}`, v.han, v.tieu_de))));
}

function moTongKet(t) {
  const kq = t.hoi_viec.map((v) => ({ id: v.id, ket_qua: "", o: null })), tl = {};
  mo(`Tổng kết ngày ${t.ngay.slice(8)}/${t.ngay.slice(5, 7)}`, h("form", { onsubmit: lam(async () => {
    await api("tong-ket", { ngay: t.ngay, viec: kq.filter((k) => k.ket_qua).map((k) => ({ id: k.id, ket_qua: k.ket_qua, ly_do: k.o?.value || "" })), tra_loi: Object.fromEntries(Object.entries(tl).map(([k, e]) => [k, e.value])) }); dongHop(); await ve(); noi("Đã chốt tổng kết");
  }) }, t.da_xong.length ? h("p", { className: "phu" }, `Đã xong ${t.da_xong.length} việc: ${t.da_xong.map((x) => x.tieu_de).join("; ")}`) : null,
    khoi("Các việc này thế nào rồi?", t.hoi_viec.map((v, i) => {
      const ly = h("input", { placeholder: "Vì sao còn tồn? (không bắt buộc)", "aria-label": "Lý do tồn: " + v.tieu_de, hidden: true, style: "margin-top:8px" }); kq[i].o = ly;
      return h("div", { className: "dong" }, h("div", { className: "than" }, h("p", { className: "ten" }, v.tieu_de), h("p", { className: "phu" }, ngay(v.han)), h("select", { "aria-label": "Kết quả: " + v.tieu_de, style: "margin-top:8px", onchange: (e) => { kq[i].ket_qua = e.target.value; ly.hidden = e.target.value !== "ton"; } }, h("option", { value: "" }, "Chưa trả lời"), h("option", { value: "xong" }, "Đã xong"), h("option", { value: "ton" }, "Còn tồn")), ly));
    })), t.cho_ai.length ? h("p", { className: "phu", style: "margin-top:12px" }, "Đang chờ: " + t.cho_ai.map((v) => `${v.nguoi_lam} (${v.tieu_de})`).join("; ")) : null,
    t.cau_hoi.map(([k, c]) => h("label", {}, c, (tl[k] = h("textarea", { rows: 2, placeholder: k === "chuan_bi" ? "" : "Mỗi việc một dòng, để trống nếu không có" })))),
    h("div", { className: "hang" }, h("button", { className: "nut chinh" }, "Chốt tổng kết"), nut("Để sau", dongHop))));
}

// ---------- Chỉ dùng khi chạy độc lập trên điện thoại ----------
const CAI = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
function manChao() {
  const cai = !!APP || CAI, t = h("input", { required: true, maxLength: 40, autocomplete: "given-name", placeholder: "Tên người khác hay gọi anh" });
  return [h("h1", {}, "Chào anh, tôi là Mây"), h("p", {}, "Mây chạy ngay trên điện thoại này. Việc, thu chi và ghi nhớ của anh không gửi đi đâu."), APP && h("p", { className: "phu", style: "margin-top:8px" }, "Nếu anh đã dùng Mây trên Safari: sao lưu ở bản đó, rồi bấm Khôi phục ở đây."),
    !cai && [h("h2", {}, "Cài lên màn hình chính trước"), h("div", { className: "nhom" }, ["Mở trang này bằng Safari.", "Bấm nút Chia sẻ, chọn “Thêm vào MH chính”.", "Mở Mây từ biểu tượng mới rồi mới nhập dữ liệu, vì dữ liệu nhập trong Safari không chuyển sang app."].map((c, i) => h("div", { className: "dong" }, h("span", { className: "nhan" }, String(i + 1)), h("span", { className: "than" }, c))))],
    h("form", { onsubmit: lam(async () => { await api("dat-ten", { ten: t.value }); await ve(); await APP?.xinNhac(); }) }, h("label", {}, "Mây gọi anh là gì? Tên này giúp Mây nhận ra việc giao cho anh.", t), h("div", { className: "hang" }, h("button", { className: "nut chinh" }, cai ? "Bắt đầu" : "Dùng thử ngay tại đây"), nut("Khôi phục từ bản sao lưu", chonKhoiPhuc)))];
}
async function giaoTep(ten, chu, loai) {
  if (APP) return APP.chiaSe(ten, chu);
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
    mo("Khôi phục bản này?", h("p", {}, `Bản sao lưu có ${moi.viec.length} việc, ${moi.giao_dich.length} khoản tiền, ${moi.ghi_nho.length} ghi nhớ.`), cu.length ? h("p", { className: "bao do", style: "margin-top:12px" }, `Toàn bộ dữ liệu đang có trên máy (${cu.length} việc) sẽ bị thay thế.`) : null,
      h("div", { className: "hang" }, nut("Khôi phục", async () => { await May.khoiPhuc(chu); dongHop(); await doi("hom"); await APP?.xinNhac(); }, cu.length ? "do" : "chinh"), cu.length ? nut("Sao lưu bản hiện tại trước", saoLuu) : null, nut("Thôi", dongHop)));
  }) });
  document.body.append(i); i.click();
}
async function batNhac() { const t = await NHAC.xinNhac(); await May.noiNhac?.().catch(() => {}); await ve(); if (t.quyen === "bat") noi("Đã bật nhắc"); }
async function dongNhac() {
  const t = await NHAC.trangThaiNhac();
  return h("div", { className: "dong" }, h("div", { className: "than" }, h("p", {}, t.quyen === "bat" ? `Mây nhắc cả khi đang đóng. Đang hẹn ${t.so} lần nhắc.${t.cho ? " Có thay đổi chưa gửi được vì mất mạng." : ""}` : t.quyen === "tat" ? "Thông báo của Mây đang bị tắt. Anh bật lại trong Cài đặt iPhone, mục Thông báo, Mây." : "Mây chưa được phép hiện thông báo nên không nhắc được."),
    !APP && h("p", { className: "phu" }, "Mây chỉ gửi giờ cần nhắc lên máy chủ, không gửi tên việc."),
    h("div", { className: "hang" }, t.quyen === "tat" ? APP && nut("Mở Cài đặt", () => APP.moCaiDat(), "chinh") : t.quyen !== "bat" ? nut("Bật nhắc", batNhac, "chinh") : !APP && [nut("Gửi thử", async () => { await NHAC.thu(); noi("Đã gửi, vài giây nữa sẽ hiện"); }), nut("Tắt nhắc", async () => { await NHAC.tatNhac(); await ve(); })])));
}
async function dongHop_() {
  const c = await May.hop();
  if (c) return h("div", { className: "dong" }, h("div", { className: "than" }, h("p", {}, `Đang nhận việc từ máy tính: Zalo, Outlook, Teams. Lần nhận gần nhất: ${ngay(new Date(c.luc - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16))}.`), h("p", { className: "phu" }, "Nội dung được mã hóa trên máy tính, máy chủ không đọc được."),
    h("div", { className: "hang" }, nut("Nhận ngay", async () => { const m = await May.nhanHop(); await ve(); noi(m?.length ? `Có ${m.length} việc mới` : "Chưa có việc mới"); }), nut("Ngắt", async () => { await May.ngatHop(); await ve(); noi("Đã ngắt với máy tính"); })),
    await (async () => { const { bat } = await May.ai(); return [h("p", { style: "margin-top:14px" }, bat ? "Tab Mây AI đang dùng AI trên máy tính của anh" : "Tab Mây AI đang trả lời theo quy tắc"), h("p", { className: "phu" }, "Mỗi câu hỏi gửi kèm việc, lịch, kết quả, thu chi và ghi nhớ liên quan sang máy tính, đã mã hóa. Không dịch vụ nào đọc được."), h("div", { className: "hang" }, nut(bat ? "Tắt AI" : "Bật AI", async () => { await May.datAI(!bat); await ve(); }))]; })()));
  return h("form", { className: "dong", onsubmit: lam(async (e) => { const m = await May.ghepHop(e.target.ma.value); await ve(); noi(`Đã ghép với máy tính${m.length ? `, có ${m.length} việc mới` : ""}`); }) }, h("div", { className: "than" }, h("label", { style: "margin:0" }, "Nhận việc từ Zalo, Outlook, Teams trên máy tính", h("input", { name: "ma", required: true, maxLength: 40, placeholder: "Mã ghép 28 ký tự", autocomplete: "off", autocapitalize: "characters", spellcheck: false })),
    h("p", { className: "phu" }, "Trên máy tính, anh mở Mây, vào Cá nhân, bấm Hiện mã ghép iPhone."), h("div", { className: "hang" }, h("button", { className: "nut chinh" }, "Ghép"))));
}
async function moDanTin() {
  const { danh_ba } = await api("ca-nhan"), f = {}, g = (k, e) => (f[k] = e), ds = h("datalist", { id: "ds_ten" }, danh_ba.map((n) => h("option", { value: n.ten })));
  const an = () => { f.o_nguoi.hidden = !f.nhom.checked || f.toi.checked; f.o_vai.hidden = f.nhom.checked && f.toi.checked; f.vai.value = danh_ba.find((n) => n.ten === (f.nhom.checked ? f.nguoi : f.ht).value.trim())?.vai_tro ?? f.vai.value; };
  const o_check = (k, chu) => h("label", { style: "display:flex;gap:10px;align-items:center;font-size:16px;color:inherit" }, g(k, h("input", { type: "checkbox", style: "width:22px;min-height:22px;margin:0", onchange: an })), chu);
  const kq = h("p", { role: "status", style: "margin-top:12px;font-weight:600" });
  mo("Dán tin nhắn", h("form", { onsubmit: lam(async () => {
    const r = await api("dan-tin", { chu: f.chu.value, hoi_thoai: f.ht.value, nguoi_gui: f.nhom.checked ? f.nguoi.value : f.ht.value, cua_toi: f.toi.checked, nhom: f.nhom.checked, vai_tro: f.vai.value });
    kq.textContent = r.trung ? "Tin này Mây đã đọc hôm nay." : r.loai === "can_phan_hoi" ? "Tin này cần anh trả lời, Mây đã đưa vào Hôm nay." : r.loai === "bao_xong" ? (r.nhiem_vu ? "Mây ghi là có vẻ đã xong, anh xác nhận ở Hôm nay." : "Mây chưa thấy việc nào khớp để đóng.") : r.loai === "khong_can" ? "Mây không thấy việc cần làm: " + r.ly_do + "." : r.tao_moi ? "Mây đã ghi một việc mới." : "Mây đã cập nhật việc đang có.";
    f.chu.value = ""; ban = false; await ve(); kq.scrollIntoView({ block: "nearest" });
  }) }, h("p", { className: "phu" }, "Mỗi lần một tin. Mây đọc ngay trên máy, không gửi đi đâu."), ds,
    h("label", {}, "Người hoặc nhóm chat", g("ht", h("input", { required: true, maxLength: 80, list: "ds_ten", autocomplete: "off", onchange: an }))), o_check("toi", "Tin này do tôi gửi"), o_check("nhom", "Đây là nhóm chat"),
    g("o_nguoi", h("label", { hidden: true }, "Ai gửi trong nhóm", g("nguoi", h("input", { maxLength: 80, list: "ds_ten", autocomplete: "off", onchange: an })))),
    g("o_vai", h("label", {}, "Người này là", g("vai", h("select", {}, Object.entries(VT).map(([k, t]) => h("option", { value: k }, t)))))),
    h("label", {}, "Nội dung tin", g("chu", h("textarea", { rows: 4, required: true, maxLength: 5000 }))), kq, h("div", { className: "hang" }, h("button", { className: "nut chinh" }, "Đọc tin"), nut("Dán từ bộ nhớ tạm", async () => { let c; try { c = await (APP ? APP.dan() : navigator.clipboard.readText()); } catch { throw new Error("Chưa lấy được. Anh chạm giữ vào ô Nội dung tin rồi chọn Dán."); } if (!c.trim()) throw new Error("Bộ nhớ tạm đang trống. Anh sao chép tin nhắn trước."); f.chu.value = c.slice(0, 5000); ban = true; }))));
}
if (RIENG) {
  navigator.storage?.persist?.().catch(() => {}); // xin iPhone giữ dữ liệu lâu dài; không chắc được chấp nhận nên vẫn cần sao lưu
  if (NHAC) {
    addEventListener("may-loi", (e) => { if (APP) baoLoi("Chưa giữ được bản dự phòng hoặc chưa đặt được nhắc. " + e.detail); }); // bản Safari mất mạng thì hiện ở mục Cá nhân, lần mở sau gửi lại
    const nhac = () => {
      if (document.hidden) return; May.datLaiNhac().catch(() => {});
      May.nhanHop?.().then(async (m) => { if (!m?.length) return; noi(`Có ${m.length} việc mới`); if (!$("o").value && !document.querySelector("dialog[open], main :is(input, textarea, select):focus")) await ve(); }).catch(() => {});
    }; nhac(); document.addEventListener("visibilitychange", nhac); addEventListener("online", nhac);
  }
  if (!APP && "serviceWorker" in navigator) {
    const cu = !!navigator.serviceWorker.controller; let dk;
    navigator.serviceWorker.register("sw.js").then((r) => { dk = r; }).catch(() => {});
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (!cu) return; if (!$("o").value && !thoai.length && !document.querySelector("dialog[open], main :is(input, textarea, select):focus")) return location.reload(); noi("Mây có bản mới", ["Cập nhật", () => location.reload()], false, true); });
    document.addEventListener("visibilitychange", () => { if (!document.hidden) dk?.update().catch(() => {}); });
  }
}

let luot = 0, dangHoi = false;
async function ve() {
  const l = ++luot, t = tab; let con;
  try { con = await MAN[t](); } catch (e) { con = [h("p", { className: "bao do", role: "alert" }, e.message + (RIENG ? "" : ". Anh mở lại cửa sổ Mây trên máy rồi thử lại.")), nut("Thử lại", ve)]; }
  if (l !== luot) return;
  if (matMang) con.unshift(h("p", { className: "bao do" }, "Mất kết nối với Mây. Đây là bản xem gần nhất."));
  $("man").replaceChildren(...con.flat(9).filter((x) => x !== null && x !== undefined && x !== false && x !== 0));
  $("tab").replaceChildren(...TAB.map(([k, n, d]) => h("button", { type: "button", "aria-current": k === tab ? "page" : false, onclick: lam(() => doi(k)) }, hinh(d), h("span", {}, n))));
  $("duoi").hidden = chao;
}
async function doi(k) { tab = k; muc = ""; tim = ""; tuan = 0; chonNgay = ""; await ve(); scrollTo(0, 0); }
// Nút ghi âm ở mọi tab: đọc xong chữ nằm trong ô nhập để anh xem lại rồi mới gửi.
$("mic").addEventListener("click", () => nghe($("o"), (k, chu) => { const m = $("mic"), dang = k === "nghe"; m.classList.toggle("doc", k === "doc"); m.classList.toggle("nghe", dang); m.setAttribute("aria-pressed", String(dang)); m.setAttribute("aria-label", dang ? "Dừng ghi âm" : "Ghi âm để nhập"); $("o").placeholder = dang || k === "doc" ? chu : CHO_NHAP; if (chu && !dang && k !== "doc") noi(chu, null, true); }));
$("nhap").addEventListener("submit", lam(async () => {
  if (dangNghe?.o === $("o")) dangNghe.dung();
  const o = $("o"), chu = o.value.trim(); if (!chu) return;
  const cuoi = async () => { thoai = thoai.slice(-60); await ve(); if (tab === "may") scrollTo(0, document.body.scrollHeight); };
  let doi = null, ghiChu = "";
  const x = RIENG && May.xet ? await May.xet(chu) : {};
  if (x.tra) { o.value = ""; thoai.push({ toi: true, chu }, { chu: x.tra.tra_loi, viec: x.tra.viec, goc: chu, ai: true }); tab = "may"; return cuoi(); }
  if (x.hoi && (await May.ai())?.bat) {
    if (dangHoi) return noi("Mây đang trả lời câu trước, anh chờ một chút");
    dangHoi = true; const truoc = []; for (let i = 1; i < thoai.length; i++) if (thoai[i].ai && thoai[i - 1].toi) truoc.push({ hoi: thoai[i - 1].chu, dap: thoai[i].chu });
    o.value = ""; doi = { chu: "Mây đang xem dữ liệu của anh…" }; thoai.push({ toi: true, chu }, doi); tab = "may"; await cuoi();
    try { const r = await May.hoiAI(chu, truoc.slice(-2)); if (r && !r.ghi) { Object.assign(doi, { chu: r.tra_loi, viec: r.viec, goc: chu, ai: true }); return await cuoi(); } }
    catch (e) { ghiChu = e.message + ", nên Mây trả lời theo cách tra từ khóa."; } finally { dangHoi = false; }
  }
  let r; try { r = await api("noi", { chu, ...(ghiChu && { la_hoi: true }) }); } catch (e) { if (doi) { doi.chu = e.message; await cuoi(); } throw e; }
  if (!doi) { o.value = ""; doi = {}; thoai.push({ toi: true, chu }, doi); tab = "may"; }
  Object.assign(doi, { chu: r.tra_loi, viec: r.viec, ghi_nho: r.ghi_nho, goc: r.loai === "hoi" && chu, phu: ghiChu }); await cuoi();
}));
// Khi bàn phím điện thoại mở: nâng ô nhập và hộp thoại lên trên bàn phím, ẩn thanh điều hướng cho rộng chỗ.
const vv = window.visualViewport;
let dangGo = false;
function khung() {
  // iPhone co cả innerHeight theo bàn phím, nên phải lấy chiều cao trang từ clientHeight.
  if (vv.scale > 1.01) return; const r = document.documentElement, cao = r.clientHeight, mo = cao - vv.height > 120;
  r.classList.toggle("go", mo); r.style.setProperty("--kb", (mo ? Math.max(0, cao - vv.height - vv.offsetTop) : 0) + "px"); r.style.setProperty("--vh", mo ? vv.height + "px" : "100dvh");
  r.style.setProperty("--ot", (mo ? vv.offsetTop : 0) + "px"); // dải nền che dưới đồng hồ đi theo phần đang nhìn thấy
  // Lúc bàn phím mở, iPhone đẩy cả trang lên và tính luôn đoạn đó vào scrollY. Kéo về chỗ cũ một lần, ô nhập tự nâng bằng --kb.
  if (mo && !dangGo && vv.offsetTop > 1) setTimeout(() => { if (vv.offsetTop > 1) scrollTo(scrollX, Math.max(0, scrollY - vv.offsetTop)); }, 80);
  dangGo = mo;
}
if (vv) { vv.addEventListener("resize", khung); vv.addEventListener("scroll", khung); khung(); }
// Tự làm mới khi anh không đang gõ dở hay mở hộp thoại.
setInterval(() => { if (!document.hidden && !$("hop").open && ["INPUT", "SELECT", "TEXTAREA"].indexOf(document.activeElement?.tagName) < 0) ve(); }, 20000);
document.addEventListener("visibilitychange", () => { if (!document.hidden && !$("hop").open) ve(); });
ve();
