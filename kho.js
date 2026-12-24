"use strict";
// Mây Core chạy ngay trong điện thoại. Cùng quy tắc với 04_may_core/may_core.py. Không gửi gì ra mạng.
// Toàn bộ dữ liệu là một bản ghi trong IndexedDB; mỗi thao tác đọc, sửa, ghi trong một giao dịch nên hỏng giữa chừng thì không ghi gì.
(() => {
  const PT = typeof module !== "undefined" ? require("./phan_tich.js") : window.MayPT;
  const { nfc, cauHoi, timHan, timTien, linhVuc, duAn, tieuDe, phanTich, giongNhau, ngayCua, cong } = PT;
  const BAN = "0.8.1", GIU = 8000; // GIU: thời gian còn hoàn tác được, chưa gửi dòng lịch sử đi
  const TT = { moi: "Mới tiếp nhận", cho_xac_nhan: "Chờ xác nhận", da_len_ke_hoach: "Đã lên kế hoạch", dang_lam: "Đang thực hiện", cho_nguoi_khac: "Chờ người khác", tam_hoan: "Tạm hoãn", hoan_thanh: "Hoàn thành", da_huy: "Đã hủy" };
  const LV = { cong_ty: "Công ty", du_an: "Dự án", gia_dinh: "Gia đình", ca_nhan: "Cá nhân", tai_chinh: "Tài chính", suc_khoe: "Sức khỏe", quan_he: "Quan hệ", hoc_tap: "Học tập", y_tuong: "Ý tưởng" };
  const VAI = ["", "sep", "dong_nghiep", "gia_dinh", "khac"], TIEN = ["du_kien", "cho_xac_nhan", "da_phat_sinh", "da_xac_nhan"];
  const SUA = ["tieu_de", "mo_ta", "linh_vuc", "du_an", "nguoi_giao", "nguoi_lam", "phoi_hop", "han", "lich_de_xuat", "quan_trong", "khan", "thoi_luong", "trang_thai", "phu_thuoc", "buoc_tiep", "lich_nhac", "bang_chung", "ly_do_ton", "muc_excel"];
  const BANG = ["viec", "lich_su", "tin", "danh_ba", "giao_dich", "su_kien", "ghi_nho", "tong_ket"];
  class LoiNhap extends Error {}
  const p2 = (n) => String(n).padStart(2, "0"), iso = (d) => `${ngayCua(d)}T${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
  const trong = () => ({ phien: 1, dem: 0, ch: {}, ...Object.fromEntries(BANG.map((b) => [b, []])) });
  // Việc công ty, dự án còn mở thì theo dõi hằng ngày cho tới khi có kết quả.
  const theoDoi = (v) => !dong(v) && !["cho_xac_nhan", "tam_hoan"].includes(v.trang_thai);
  const kd = (x) => String(x ?? "").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, " ").trim();
  const TU_CHUNG = new Set("co gi nao la cua cho toi anh chi may cac nhung da dang chua khong duoc va voi trong ngay hom nay viec cong du an ho so den toi dau roi the thi con ra sao bao nhieu ai khi khu kcn kdc tdc duong hang muc".split(" "));
  const tuRieng = (x) => [...new Set(kd(x).split(" ").filter((t) => t && !TU_CHUNG.has(t) && (t.length > 1 || /\d/.test(t))))];
  const TEN_TAT = [["my phuoc tan van", "mptv"], ["khu dan cu", "kdc"], ["khu tai dinh cu|tai dinh cu|khu tdc", "tdc"], ["khu do thi", "kdt"], ["khu cong nghiep", "kcn"], ["an sinh xa hoi", "asxh"], ["nha o xa hoi", "noxh"], ["duong sat", "duongsat"],
    ["(?:quoc lo|ql) ?(\\d+)", "ql$1"], ["(?:vanh dai|vd) ?(\\d)", "vd$1"], ["(?:dt|tinh lo) ?(\\d{3})", "dt$1"], ["ap (\\d+[a-z]?)", "ap$1"], ["my phuoc (\\d)", "mp$1"], ["(\\d+) ha", "$1ha"], ["tp hcm|tphcm|tp ho chi minh|ho chi minh", "hcm"], ["thu dau mot", "tdm"], ["chanh phu hoa", "cph"]].map(([a, b]) => [new RegExp(`\\b(?:${a})\\b`, "g"), b]);
  const LOAI_DA = new Set(["kdc", "tdc", "kdt", "kcn", "asxh", "noxh", "bot", "duong"]), CHUNG_TEN = new Set([...TU_CHUNG, "dan", "cu", "vi", "tai", "lan", "moi", "nhat", "so", "nghiep"]);
  const tenDA = (x) => {
    const g = String(x ?? "").replace(/\(.*?\)/g, " "); let c = kd(g.trim() ? g : x); for (const [a, b] of TEN_TAT) c = c.replace(a, b);
    const w = [...new Set(c.split(" "))]; return { c, w: w.filter((y) => y && !LOAI_DA.has(y) && !CHUNG_TEN.has(y) && (y.length > 1 || /\d/.test(y))), l: w.filter((y) => LOAI_DA.has(y)) };
  };
  const chonDuAn = (cau, ds) => {
    const q = tenDA(cau), chu = new Set(q.c.split(" ")); let r = [];
    for (const t of ds) {
      const { c, w, l } = tenDA(t), k = w.filter((y) => chu.has(y)), so = w.filter((y) => /\d/.test(y)), manh = so.filter((y) => /[a-z]/.test(y)), ha = kd(t).replace(/ ha/g, "ha").match(/\b\d+ha\b/g), hc = q.c.match(/\b\d+ha\b/g); if (/cong tac trinh duyet/.test(c) || (ha && hc && !ha.some((y) => hc.includes(y)))) continue;
      if (w.length && !so.length && new RegExp(`\\b${w.join(" ")} \\d{1,2}[a-z]?\\b`).test(q.c)) continue; // "Thạnh Đức 2" không phải "Thạnh Đức"
      if (k.length > 1 && k.length < w.length && !new RegExp(`\\b${k.join("\\b.*\\b")}\\b`).test(q.c)) continue; // "Hiệp Vĩnh" không phải "Vĩnh Hiệp"
      if (!w.length ? c && ` ${q.c} `.includes(` ${c} `) : k.length && so.every((y) => chu.has(y)) && (k.length === w.length || k.length > 1 || manh.length) && (manh.length || k.length * 3 >= w.length)) r.push([k.length || 1, l, t]);
    }
    const cao = Math.max(0, ...r.map((x) => x[0])); r = r.filter((x) => x[0] === cao); const cung = r.filter((x) => x[1].some((y) => q.l.includes(y))); return (cung.length ? cung : r).map((x) => x[2]);
  };
  const khacNhau = (ds) => new Set(ds.map((t) => { const { w, l } = tenDA(t); return [...w].sort().join() + "|" + [...l].sort().join(); })).size > 1;
  const dong = (v) => v.trang_thai === "hoan_thanh" || v.trang_thai === "da_huy";

  // Tên lịch bỏ phần ngày giờ, vì ngày giờ đã hiện riêng. Cùng quy tắc với ten_lich trong may_core.py.
  const GIO = /(?:^|\s)(?:(?:lúc|vào) )?\d{1,2}(?:h|:| giờ ?)(?:\d{2})?(?!\d)(?: ?(?:sáng|trưa|chiều|tối))?(?![\p{L}\p{N}_])/iu;
  function tenLich(s, cum) {
    const n = nfc(cum.replace(GIO, "")), i = n ? s.toLowerCase().indexOf(n.toLowerCase()) : -1;
    if (i >= 0) s = s.slice(0, i) + s.slice(i + n.length);
    return nfc(s.replace(GIO, " ").replace(/\s(?:vào|lúc)\s*$/iu, ""));
  }
  function kiemHan(v) {
    if (v === null || v === undefined || v === "") return null;
    const m = /^(\d{4})-(\d\d)-(\d\d)(?:T([01]\d|2[0-3]):[0-5]\d)?$/.exec(v);
    if (!m) throw new LoiNhap("Thời hạn không đúng dạng");
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    if (d.getUTCDate() !== +m[3] || d.getUTCMonth() !== +m[2] - 1) throw new LoiNhap("Ngày không tồn tại");
    return v;
  }
  function kiem(o) {
    if ("trang_thai" in o && !(o.trang_thai in TT)) throw new LoiNhap("Trạng thái không hợp lệ");
    if ("linh_vuc" in o && !(o.linh_vuc in LV)) throw new LoiNhap("Lĩnh vực không hợp lệ");
    for (const k of ["quan_trong", "khan"]) if (k in o && ![1, 2, 3].includes(o[k])) throw new LoiNhap("Mức độ phải là 1, 2 hoặc 3");
  }

  class Kho {
    constructor(s, nay = new Date()) { this.s = s; this.nay = nay; this.toi = s.ch.ten || "Tôi"; }
    id() { return ++this.s.dem; }
    su(nv, truong, cu, moi, nguon, luc = this.nay) { this.s.lich_su.push({ id: this.id(), nhiem_vu_id: nv, luc: iso(luc), truong, cu, moi, nguon }); }

    themViec(o, nguon = "Anh nhập") {
      const t = nfc(o.tieu_de);
      if (!t) throw new LoiNhap("Việc cần có tiêu đề");
      const v = { mo_ta: "", linh_vuc: "ca_nhan", du_an: "", nguoi_giao: "", nguoi_lam: this.toi, phoi_hop: "", tiep_nhan: iso(this.nay), han_goc: "", lich_de_xuat: null, quan_trong: 2, khan: 1, thoi_luong: null,
        trang_thai: "moi", phu_thuoc: "", buoc_tiep: "", lich_nhac: "", do_chac: 1, bang_chung: "", loai: "", cam_ket: 0, ly_do: "", goi_y_xong: "", ly_do_ton: "", hoi_thoai: "",
        ...o, tieu_de: t.slice(0, 200), nguon, han: kiemHan(o.han), cap_nhat: iso(this.nay) };
      kiem(v); v.id = this.id(); v.ma = "NV" + String(this.s.viec.length + 1).padStart(5, "0");
      this.s.viec.push(v); this.su(v.id, "tao", null, v.tieu_de, nguon);
      return v;
    }
    lay(id) { const v = this.s.viec.find((x) => x.id === +id); if (!v) throw new LoiNhap("Không có việc này"); return v; }
    suaViec(id, o, nguon = "Anh sửa") {
      const v = this.lay(id); o = { ...o };
      if (Object.keys(o).some((k) => !SUA.includes(k))) throw new LoiNhap("Trường không được sửa");
      if ("han" in o) o.han = kiemHan(o.han);
      if ("tieu_de" in o && !(o.tieu_de = nfc(o.tieu_de).slice(0, 200))) throw new LoiNhap("Việc cần có tiêu đề");
      kiem(o);
      for (const [k, x] of Object.entries(o)) if (v[k] !== x) { this.su(v.id, k, v[k], x, nguon); v[k] = x; v.cap_nhat = iso(this.nay); }
      if (dong(v)) v.goi_y_xong = "";
    }
    xem(v) {
      const mo = !dong(v), h = v.han, n = iso(this.nay), con = h ? (Date.parse(h.slice(0, 10)) - Date.parse(n.slice(0, 10))) / 864e5 : null;
      const qua_han = !!(mo && h && (h.length > 10 ? h < n.slice(0, 16) : h < n.slice(0, 10)));
      return { ...v, qua_han, khan_tinh: Math.max(v.khan, h && con <= 1 ? 3 : h && con <= 3 ? 2 : 1), ten_trang_thai: qua_han ? "Quá hạn" : TT[v.trang_thai], ten_linh_vuc: LV[v.linh_vuc] };
    }
    viec(tatCa = false) {
      const k = (v) => [v.qua_han ? 0 : 1, -v.khan_tinh, -v.quan_trong, v.han || "9", v.id];
      return this.s.viec.filter((v) => tatCa || !dong(v)).map((v) => this.xem(v)).sort((a, b) => { const x = k(a), y = k(b); for (let i = 0; i < 5; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1; return 0; });
    }

    nhanTin({ hoi_thoai, nguoi_gui, chu, cua_toi = false, nhom = false, luc = this.nay, nguon = "Tin anh dán" }) {
      chu = nfc(chu); hoi_thoai = nfc(hoi_thoai); nguoi_gui = nfc(nguoi_gui) || hoi_thoai;
      if (!chu || !hoi_thoai) throw new LoiNhap("Cần có nội dung tin và tên người hoặc nhóm");
      const ngay = iso(luc).slice(0, 10);
      if (this.s.tin.some((t) => t.chu === chu && t.hoi_thoai === hoi_thoai && t.cua_toi === cua_toi && t.nguoi_gui === nguoi_gui && t.luc.slice(0, 10) === ngay)) return { trung: true };
      const ben = cua_toi || !nhom ? hoi_thoai : nguoi_gui;
      let n = this.s.danh_ba.find((x) => x.ten === ben);
      if (!n && !(nhom && cua_toi)) this.s.danh_ba.push((n = { ten: ben, vai_tro: "" }));
      const pt = phanTich(chu, luc, cua_toi, n?.vai_tro ?? "", nhom, this.toi), [nv, tao_moi] = this.ghiViec(pt, nguon, hoi_thoai, ben, luc);
      if (cua_toi) for (const t of this.s.tin) if (t.hoi_thoai === hoi_thoai && t.loai === "can_phan_hoi" && t.luc <= iso(luc)) t.da_xu_ly = true;
      this.s.tin.push({ id: this.id(), nguon, hoi_thoai, nhom, nguoi_gui, cua_toi, chu, luc: iso(luc), loai: pt.loai, nhiem_vu_id: nv, da_xu_ly: pt.loai !== "can_phan_hoi" });
      return { trung: false, loai: pt.loai, nhiem_vu: nv, tao_moi, ly_do: pt.ly_do };
    }
    ghiViec(pt, nguon, hoi_thoai, ben, luc) {
      const loai = pt.loai;
      if (loai === "khong_can" || loai === "can_phan_hoi") return [null, false];
      const src = `${nguon}: ${hoi_thoai}, ${p2(luc.getHours())}:${p2(luc.getMinutes())} ${p2(luc.getDate())}/${p2(luc.getMonth() + 1)}`;
      const mo = this.s.viec.filter((v) => v.hoi_thoai === hoi_thoai && !dong(v)).reverse(), minh = mo.filter((v) => v.nguoi_lam === this.toi);
      const gan = minh.filter((v) => luc - new Date(v.tiep_nhan) <= 2 * 864e5 && v.loai !== "cam_ket");
      if (loai === "bao_xong") {
        const v = minh.find((x) => giongNhau(x.tieu_de, pt.tieu_de) >= 0.3) ?? (gan.length === 1 ? gan[0] : null);
        if (v) v.goi_y_xong = src; // chỉ gợi ý, không tự đóng việc
        return [v?.id ?? null, false];
      }
      let trung = mo.find((v) => giongNhau(v.tieu_de, pt.tieu_de) >= 0.6);
      if (loai === "cam_ket" && !trung && pt.tieu_de.split(" ").length <= 7) {
        if (gan.length === 1) trung = gan[0];
        else if (gan.length > 1) { pt.do_chac = 0.5; pt.ly_do = `anh hẹn nhưng đang có ${gan.length} việc trong hội thoại này, chưa rõ việc nào`; }
      }
      if (trung) {
        if (loai === "cam_ket") { trung.cam_ket = 1; this.su(trung.id, "cam_ket", "0", "1", src, luc); }
        if (pt.han && pt.han !== trung.han) { this.suaViec(trung.id, { han: pt.han }, src); trung.han_goc = pt.han_goc; }
        this.su(trung.id, "nhac_lai", null, null, src, luc);
        return [trung.id, false];
      }
      const giao = loai === "toi_giao";
      return [this.themViec({ tieu_de: pt.tieu_de, linh_vuc: loai === "mua_sam" ? "gia_dinh" : pt.linh_vuc, du_an: pt.du_an, nguoi_giao: giao || loai === "cam_ket" ? this.toi : ben, nguoi_lam: giao ? ben : this.toi, tiep_nhan: iso(luc),
        han: pt.han, han_goc: pt.han_goc, quan_trong: loai === "sep_giao" ? 3 : 2, khan: pt.gap ? 3 : 1, loai, cam_ket: +(loai === "cam_ket"), do_chac: pt.do_chac, ly_do: pt.ly_do,
        trang_thai: pt.do_chac < 0.8 ? "cho_xac_nhan" : giao ? "cho_nguoi_khac" : "moi", hoi_thoai, buoc_tiep: giao ? "Kiểm tra phản hồi khi gần đến hạn" : "", lich_nhac: loai === "mua_sam" ? "Đề xuất: trước giờ về nhà" : "" }, src).id, true];
    }

    noi(chu, laViec = false, laHoi = false) { // laViec: anh bấm "Lưu thành việc", nên không coi là câu hỏi nữa
      const s = nfc(chu).slice(0, 5000), t = s.toLowerCase(), nay = this.nay;
      if (!s) throw new LoiNhap("Anh chưa nhập nội dung");
      if (!laViec) { const [hoi, ngay] = cauHoi(s, nay); if (hoi || laHoi) return { loai: "hoi", ...this.traLoiHoi(hoi || "khac", ngay) }; }
      let m = /^(?:tìm|tra) (.+)/u.exec(t);
      if (m && !laViec) return { loai: "hoi", ...this.tim(m[1]) };
      m = /^(?:ghi nhớ|nhớ là|nhớ rằng)[: ]+(.+)/iu.exec(s);
      if (m) { this.s.ghi_nho.push({ id: this.id(), luc: iso(nay), chu: m[1], nguon: "Anh nói với Mây" }); return { loai: "ghi_nho", tra_loi: "Mây đã ghi nhớ." }; }
      const tien = timTien(s); m = /^(đã chi|chi|đã mua|trả tiền|đã trả|thu|nhận|lương|dự kiến chi|dự chi)(?![\p{L}\p{N}_])(?! (?:xếp|thập|dọn|gom|hồi|tiết|hồ sơ|bàn giao))/u.exec(t);
      if (tien && m && !laViec) {
        const chieu = ["thu", "nhận", "lương"].includes(m[1]) ? "thu" : "chi", du = m[1].startsWith("dự");
        this.s.giao_dich.push({ id: this.id(), luc: iso(nay), chieu, so_tien: tien, noi_dung: s, trang_thai: du ? "du_kien" : "cho_xac_nhan" });
        return { loai: "tien", tra_loi: `Mây ghi ${du ? "khoản dự kiến " : ""}${chieu} ${String(tien).replace(/\B(?=(\d{3})+$)/g, ".")} đồng${du ? "." : ", chờ anh xác nhận."}` };
      }
      const [han, cum] = timHan(s, nay);
      if (!laViec && (/^(?:lịch|họp)(?![\p{L}\p{N}_])/u.test(t) || /^(?:lịch |tôi |anh |mình |có )*họp(?![\p{L}\p{N}_])/u.test(nfc(tenLich(s, cum)).toLowerCase())) && han?.includes("T")) {
        this.s.su_kien.push({ id: this.id(), bat_dau: han, tieu_de: tieuDe(tenLich(s.replace(/^lịch[: ]+/iu, ""), cum), "", this.toi), linh_vuc: "cong_ty" });
        return { loai: "lich", tra_loi: `Mây đã thêm lịch lúc ${han.slice(11)} ngày ${han.slice(8, 10)}/${han.slice(5, 7)}.` };
      }
      const mua = /^(?:nhớ |cần )?mua(?![\p{L}\p{N}_])/u.test(t);
      const v = this.themViec({ tieu_de: tieuDe(s, cum, this.toi), han, han_goc: cum, linh_vuc: mua ? "gia_dinh" : linhVuc(s), du_an: duAn(s), loai: mua ? "mua_sam" : "", nguoi_giao: this.toi });
      return { loai: "viec", tra_loi: "Mây đã thêm việc" + (han ? `, hạn ${cum.toLowerCase()}.` : ". Việc này chưa có hạn."), viec: [this.xem(v)] };
    }
    traLoiHoi(hoi, ngay) {
      const v = this.viec();
      if (hoi === "khac") return { tra_loi: "Mây chưa trả lời được câu này. Nếu đây là việc cần làm, anh bấm Lưu thành việc.", viec: [] };
      if (hoi === "so") return this.traLoiSo(ngay);
      if (hoi === "ngay") {
        const nay = ngay === iso(this.nay).slice(0, 10), ten = nay ? "Hôm nay" : `Ngày ${ngay.slice(8)}/${ngay.slice(5, 7)}`;
        const lich = this.s.su_kien.filter((x) => x.bat_dau.slice(0, 10) === ngay).sort((a, b) => (a.bat_dau < b.bat_dau ? -1 : 1)), duoi = lich.length ? ` Lịch: ${lich.map((x) => `${x.bat_dau.slice(11, 16)} ${x.tieu_de}`).join("; ")}.` : "";
        if (nay) { const h = this.homNay(); return { tra_loi: (h.so_mo ? `Hôm nay anh có ${h.so_mo} việc đang mở, ${h.qua_han.length} việc quá hạn, ${h.cho_nguoi_khac.length} việc chờ người khác.` : "Hôm nay anh chưa có việc nào đang mở.") + duoi, viec: h.ba_viec }; }
        const ds = v.filter((x) => (x.han ?? "").slice(0, 10) === ngay);
        return { tra_loi: (ds.length ? `${ten} có ${ds.length} việc đến hạn.` : `${ten} chưa có việc nào đến hạn.`) + duoi, viec: ds };
      }
      const [ten, loc] = { mo: ["đang mở", () => true], qua_han: ["quá hạn", (x) => x.qua_han], cho: ["đang chờ người khác", (x) => x.trang_thai === "cho_nguoi_khac"], sep: ["sếp giao", (x) => x.loai === "sep_giao"], mua: ["cần mua", (x) => x.loai === "mua_sam"] }[hoi];
      const ds = v.filter(loc); return { tra_loi: ds.length ? `Có ${ds.length} việc ${ten}.` : `Không có việc nào ${ten}.`, viec: ds };
    }
    // Các dòng kết quả anh đã lưu, kèm tình trạng thật: chỉ nói đã vào Excel khi máy tính báo đã ghi.
    traLoiSo(ngay) {
      const nd = (x) => `${x.slice(8, 10)}/${x.slice(5, 7)}`, ds = (this.s.so ?? []).filter((x) => !ngay || x.luc.slice(0, 10) === ngay).reverse(), khi = ngay ? ` ngày ${nd(ngay)}` : "";
      if (!ds.length) return { tra_loi: `Mây chưa lưu dòng kết quả nào${khi}. Để ghi vào Excel, anh mở một việc, bấm Ghi kết quả rồi chạm hạng mục.`, viec: [] };
      const TEN = { xong: "đã vào Excel", cho: "đang chờ máy tính ghi", loi: "chưa ghi được", rieng: "chỉ lưu trong Mây" }, loai = (x) => (x.tt === "mo" ? "cho" : x.tt), dem = {}; for (const x of ds) dem[loai(x)] = (dem[loai(x)] || 0) + 1;
      return { tra_loi: `Mây đã lưu ${ds.length} dòng kết quả${khi}: ${Object.keys(TEN).filter((k) => dem[k]).map((k) => `${dem[k]} ${TEN[k]}`).join(", ")}.${ds.length > 5 ? " 5 dòng mới nhất:" : ""}`, viec: [],
        ghi_nho: ds.slice(0, 5).map((x) => ({ chu: [nd(x.ngay), x.du_an, x.ten_muc, x.noi_dung].filter(Boolean).join(" · ") + `. ${x.tt === "mo" ? "File Excel đang mở, máy tính chờ để ghi" : TEN[x.tt][0].toUpperCase() + TEN[x.tt].slice(1)}${x.tt === "loi" && x.loi ? ": " + x.loi : ""}.` })) };
    }
    // Câu có vẻ là câu hỏi thì đưa cho AI; câu giao việc giữ nguyên cách ghi tại máy.
    laHoi(chu) {
      const s = nfc(chu).toLowerCase(), t = s.replace(/[?!.,]+/g, " ").trim(), c = (r) => new RegExp(`(?<![\\p{L}])(?:${r})(?![\\p{L}])`, "u").test(t);
      if (/^(?:ghi nhớ|nhớ là|nhớ rằng)/u.test(t)) return false;
      if (s.endsWith("?") || cauHoi(s, this.nay)[0] || /^(?:tìm|tra|tóm tắt|liệt kê|cho (?:tôi|anh|mình) (?:biết|xem)) /u.test(t) || c("tới đâu|đến đâu|ra sao|thế nào|bao nhiêu|bao giờ|khi nào|vì sao|tại sao|sao rồi|thì sao")) return true;
      if (/^(?:hỏi|nhắc|nhờ|bảo|gửi|kiểm tra|rà soát|soạn|lập|chuẩn bị|hoàn thành|hoàn thiện|duyệt|chỉnh|sửa|cập nhật|gọi|nộp|in|ký|trình|báo cáo|đặt|viết|đọc|chuyển|xử lý|bổ sung|theo dõi|lưu|ghi)(?![\p{L}])/u.test(t)) return false;
      return c("gì(?! (?:đó|đấy)(?![\\p{L}]))|nào|ai|đâu|mấy") || /(?<![\p{L}])(?:chưa|không|ko|hả|nhỉ)$/u.test(t);
    }
    // Dữ liệu gửi kèm câu hỏi cho AI. Không có tin nhắn, thư nguyên văn. Mục nào nhiều thì ưu tiên dòng khớp chữ trong câu hỏi, rồi tới dòng mới.
    // Câu nào tra được chắc chắn từ danh sách việc, lịch thì app tự trả lời; chỉ câu còn lại mới đưa cho AI.
    xet(cau, excel) {
      if (!this.laHoi(cau)) return { hoi: false };
      const loai = cauHoi(cau, this.nay)[0]; if (["so", "ngay", "cho", "sep", "mua"].includes(loai) || /^(?:tìm|tra) /iu.test(cau)) return { hoi: false };
      const tra = this.traViec(cau, excel); return tra ? { hoi: true, tra } : { hoi: !loai || loai === "khac" };
    }
    // Các dự án khớp câu hỏi nhất. Mã có số ("Ấp 3A", "QL13") phải đúng hẳn; câu nêu loại (KDC, TĐC, KCN...) thì lấy tên cùng loại. Cùng cách với chon_du_an trong 04_may_core/tra_kho.py.
    duAnTrong(cau, excel) {
      const ds = new Map(); for (const x of [...excel.map((x) => x[1]), ...(this.s.so ?? []).map((x) => x.du_an), ...this.s.viec.map((x) => x.du_an)]) if (x) ds.set(kd(x), x);
      return chonDuAn(cau, [...ds.values()]).map(kd);
    }
    thuocDuAn(duAn, ten, chu = "") {
      const c = kd(ten), n = ` ${kd(chu)} `;
      return duAn.some((k) => { const t = tuRieng(k); return c === k || (c && (k.includes(c) || c.includes(k))) || (t.length && t.every((w) => n.includes(` ${w} `))); });
    }
    traViec(cau, excel) {
      let t = " " + nfc(cau).toLowerCase().replace(/[?!.,;:]+/g, " ") + " "; const bo = (r) => { const m = new RegExp(`(?<![\\p{L}\\p{N}])(?:${r})(?![\\p{L}\\p{N}])`, "giu"), co = m.test(t); t = t.replace(m, " "); return co; };
      if (/^ (?:xóa|xoá|hủy|huỷ|bỏ|sửa|đổi|dời|đánh dấu|gửi mail|gửi thư|nhắn) /u.test(t)) return { tra_loi: "Mây chưa tự làm được việc đó. Anh mở việc hoặc lịch cần đổi để sửa trong app, hoặc bấm Lưu thành việc nếu cần ghi lại.", viec: [] };
      const nay = this.nay, hn = iso(nay).slice(0, 10), nd = (x) => `${x.slice(8, 10)}/${x.slice(5, 7)}`, duAn = this.duAnTrong(cau, excel), mo = this.viec().filter((v) => v.trang_thai !== "cho_xac_nhan" || v.nguon);
      const cuoi = cong(ngayCua(nay), 6 - ((nay.getDay() + 6) % 7)), tuan = bo("(?:trong |cả )?tuần này"), homNay = bo("hôm nay"), mai = !tuan && bo("ngày mai|sáng mai|chiều mai|mai"), ngayMai = cong(ngayCua(nay), 1);
      const lich = bo("(?:cuộc |buổi |lịch )?họp|lịch"), viec = bo("(?:công )?việc|nhiệm vụ|đầu việc"), giao = bo("giao(?: cho)?"), cho = bo("chờ"), gd = bo("(?:của |trong )?gia đình|việc nhà|ở nhà"), ct = bo("công ty"), tre = bo("quá hạn|trễ hạn|trễ"), truoc = bo("(?:làm )?gì trước|trước tiên|ưu tiên|quan trọng nhất|gấp nhất|gấp|trước"), tinh = duAn.length > 0 && bo("tình hình|tiến độ|tóm tắt|diễn biến|(?:tới|đến) đâu|ra sao|(?:như )?thế nào|sao rồi|mới nhất|có gì mới|giúp"), chua = bo("chưa xong|còn lại|dở dang|đang mở|còn mở|tồn đọng"), lam = bo("cần làm|phải làm|cần xử lý|phải xử lý|làm");
      // Người được nhắc: so cả dấu, để "Lan" không lẫn với "lần".
      const nguoi = [...new Set(mo.flatMap((v) => [v.nguoi_giao, v.nguoi_lam]).concat(this.s.danh_ba.map((x) => x.ten)).filter((x) => x && x !== this.toi))].filter((x) => { const a = nfc(x).toLowerCase().replace(/\(.*?\)/g, "").trim(), c = a.split(" ").at(-1); return [a, c].some((y) => y.length > 1 && t.includes(` ${y} `)); });
      for (const x of nguoi) for (const w of nfc(x).toLowerCase().replace(/\(.*?\)/g, "").split(" ")) bo(w); for (const k of duAn) { const w = new Set(k.split(" ")); t = t.split(" ").filter((x) => !w.has(kd(x))).join(" ") + " "; }
      bo("dự án|kcn|kdc|tđc|khu|tôi|anh|chị|em|mình|mây|cho|của|có|những|các|nào|gì|mấy|bao nhiêu|cái|cần|phải|còn|đang|đã|là|không|chưa|hả|vậy|thế|ạ|nhỉ|ai|với|về|thì|cuộc|buổi|trong|ở|bên|hết|tất cả|liệt kê|biết|xem|nữa|và|được|bị|này|rồi|hiện|nay|giờ");
      if (t.trim()) return null; // còn chữ chưa hiểu thì để AI trả lời, không đoán
      if (tinh && (lich || giao || nguoi.length || tre || tuan || homNay || mai)) return null;
      const tenDu = [...new Set([...excel.map((x) => x[1]), ...(this.s.so ?? []).map((x) => x.du_an), ...mo.map((v) => v.du_an)].filter((x) => x && duAn.includes(kd(x))))].filter((x, i, a) => a.findIndex((y) => kd(y) === kd(x)) === i);
      if (khacNhau(tenDu)) return { tra_loi: "Mây thấy nhiều dự án có tên gần giống nhau:\n" + tenDu.slice(0, 8).map((x) => "- " + x).join("\n") + "\nAnh hỏi lại kèm tên đầy đủ để Mây tra đúng dự án.", viec: [] };
      const kem = (v) => (v.han ? (v.qua_han ? `quá hạn từ ${nd(v.han)}` : `hạn ${nd(v.han)}${v.han.length > 10 ? " " + v.han.slice(11, 16) : ""}`) : "chưa có hạn"), ke = (ds) => ds.slice(0, 8).map((v) => `- ${v.tieu_de}: ${kem(v)}`).join("\n") + (ds.length > 8 ? `\n- và ${ds.length - 8} việc khác` : ""), tra = (dau, ds, them = "") => ({ tra_loi: dau + (ds.length ? ":\n" + ke(ds) : ".") + them, viec: ds.slice(0, 8) });
      if (lich && !viec && !giao && !nguoi.length && (tuan || mai || homNay)) {
        const [a, b, ten] = tuan ? [hn, cuoi, "Từ hôm nay đến Chủ nhật"] : mai ? [ngayMai, ngayMai, "Ngày mai"] : [hn, hn, "Hôm nay"], hop = /họp/iu.test(cau), ds = this.s.su_kien.filter((x) => x.bat_dau.slice(0, 10) >= a && x.bat_dau.slice(0, 10) <= b && (!hop || /họp/iu.test(x.tieu_de)) && (!duAn.length || this.thuocDuAn(duAn, "", x.tieu_de))).sort((x, y) => (x.bat_dau < y.bat_dau ? -1 : 1));
        return { tra_loi: ds.length ? `${ten} anh có ${ds.length} ${hop ? "cuộc họp" : "lịch"}:\n` + ds.map((x) => `- ${nd(x.bat_dau)} ${x.bat_dau.slice(11, 16)}: ${x.tieu_de}`).join("\n") : `${ten} anh không có ${hop ? "cuộc họp" : "lịch"} nào trong Mây.`, viec: [] };
      }
      if (tinh) { // tình hình dự án: các dòng mới nhất đúng như đã ghi, không để AI chọn vì AI hay sót dòng quan trọng
        const nk = excel.filter((x) => this.thuocDuAn(duAn, x[1])), chuaGhi = [...(this.s.so ?? [])].reverse().filter((x) => x.tt !== "xong" && this.thuocDuAn(duAn, x.du_an)), v = mo.filter((x) => this.thuocDuAn(duAn, x.du_an, x.tieu_de + " " + x.mo_ta));
        const dg = [...chuaGhi.map((x) => [x.ngay, 0, x.ten_muc, x.noi_dung, null]), ...nk].sort((a, b) => ((a[0] ?? "") < (b[0] ?? "") ? 1 : (a[0] ?? "") > (b[0] ?? "") ? -1 : 0)).slice(0, 6); if (!dg.length && !v.length) return null;
        return { tra_loi: (dg.length ? `Mới nhất trong nhật ký dự án ${tenDu[0] ?? ""}:\n` + dg.map((x) => `- ${x[0] ? nd(x[0]) + ", " : ""}${x[2] ? x[2] + ": " : ""}${x[3]} (${x[4] === null ? "chưa vào Excel" : x[4] ? "xong" : "chưa xong"})`).join("\n") : "Nhật ký dự án chưa có dòng nào trong Mây.") + (v.length ? `\nViệc đang mở (${v.length}):\n${ke(v)}` : "\nKhông có việc đang mở."), viec: v.slice(0, 8) };
      }
      if (lich || !(viec || giao || lam || truoc || tre || cho || chua)) return null;
      if (giao && !nguoi.length) return null;
      let ds = mo, ten = [];
      if (nguoi.length) { const toiGiao = giao && /(?<![\p{L}])(?:tôi|anh|mình) giao/iu.test(cau) && !/giao (?:cho )?(?:tôi|mình)/iu.test(cau); ds = ds.filter((v) => nguoi.includes(giao && !toiGiao ? v.nguoi_giao : v.nguoi_lam) || (!giao && nguoi.includes(v.nguoi_giao))); ten.push(giao ? (toiGiao ? `anh giao ${nguoi.join(", ")}` : `${nguoi.join(", ")} giao`) : `liên quan ${nguoi.join(", ")}`); }
      if (cho && !nguoi.length) { ds = ds.filter((v) => v.trang_thai === "cho_nguoi_khac"); ten.push("đang chờ người khác"); }
      if (gd) { ds = ds.filter((v) => v.linh_vuc === "gia_dinh"); ten.push("gia đình"); } else if (ct) { ds = ds.filter((v) => ["cong_ty", "du_an"].includes(v.linh_vuc)); ten.push("công ty"); }
      if (duAn.length) { ds = ds.filter((v) => this.thuocDuAn(duAn, v.du_an, v.tieu_de + " " + v.mo_ta)); ten.push(`của dự án ${tenDu[0] ?? "này"}`); }
      if (tre) { ds = ds.filter((v) => v.qua_han); ten.push("quá hạn"); }
      if (tuan || homNay || mai) { const b = tuan ? cuoi : homNay ? hn : ngayMai; ds = ds.filter((v) => v.han && (mai ? v.han.slice(0, 10) === b : v.han.slice(0, 10) <= b)); ten.push(tuan ? "có hạn trong tuần này hoặc đã quá hạn" : homNay ? "đến hạn hôm nay hoặc đã quá hạn" : "đến hạn ngày mai"); }
      const con = duAn.length && (chua || viec) && !nguoi.length && !tre && !tuan && !homNay && !mai ? excel.filter((x) => !x[4] && this.thuocDuAn(duAn, x[1])) : [];
      const them = con.length ? `\nNhật ký Excel còn ${con.length} dòng chưa xong, mới nhất:\n` + con.slice(0, 5).map((x) => `- ${x[0] ? nd(x[0]) + ", " : ""}${x[2]}: ${x[3]}`).join("\n") : "";
      if (truoc) { ds = [...ds].sort((a, b) => b.qua_han - a.qua_han || ((a.han ?? "9") < (b.han ?? "9") ? -1 : 1)).slice(0, 5); return tra(ds.length ? `Anh nên làm trước ${ds.length} việc này, xếp theo hạn` : "Mây không thấy việc nào cần làm trước", ds); }
      const moTa = ten.length ? " " + ten.join(", ") : " đang mở"; return tra(ds.length ? `Có ${ds.length} việc${moTa}` : `Không có việc đang mở nào${moTa === " đang mở" ? "" : moTa}`, ds, them);
    }
    // Câu hỏi nhắc tới một dự án thì chỉ đưa dữ liệu của dự án đó: AI trên máy tính nhỏ, thấy nhiều dự án một lúc là trả lời lẫn.
    nguCanh(cau, excel, truoc = "") {
      const nay = this.nay, n = iso(nay), nd = (x) => (x ? `${x.slice(8, 10)}/${x.slice(5, 7)}/${x.slice(0, 4)}${x.length > 10 ? " " + x.slice(11, 16) : ""}` : "");
      let duAn = this.duAnTrong(cau, excel); if (!duAn.length && /^(?:còn|thế|vậy|rồi|ở đó|dự án (?:đó|này))(?![\p{L}])|(?:thì sao|dự án (?:đó|này))$/iu.test(cau.replace(/[?!. ]+$/u, ""))) duAn = this.duAnTrong(truoc, excel); // hỏi tiếp thì hiểu là dự án vừa hỏi
      const tu = tuRieng(cau), rieng = duAn.length > 0, chuDA = new Set(duAn.flatMap(tuRieng)), tuKhac = tu.filter((x) => !chuDA.has(x)), nhac = (x) => this.thuocDuAn(duAn, "", x);
      const diem = (chu, ds) => { const c = ` ${kd(chu)} `; return ds.filter((k) => c.includes(` ${k} `)).length; };
      const chon = (ds, chu, so, moi = so) => { const x = ds.map((v, i) => [diem(chu(v), rieng ? tuKhac : tu), i, v]), k = x.filter((a) => a[0]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, so), da = new Set(k.map((a) => a[1])); return [...k, ...x.filter((a) => !da.has(a[1])).slice(0, Math.max(0, Math.min(moi, so - k.length)))].sort((a, b) => a[1] - b[1]).map((a) => a[2]); };
      const muc = (ten, ds, f) => (ds.length ? `\n${ten}\n${ds.map((x) => "- " + f(x)).join("\n")}\n` : ""), g = (x) => nfc(String(x ?? "")).slice(0, 300), co = (t, x) => (x ? `, ${t} ${g(x)}` : "");
      const v = this.viec(true), mo = v.filter((x) => !dong(x)), xong = new Map(this.s.lich_su.filter((l) => l.truong === "trang_thai" && l.moi === "hoan_thanh").map((l) => [l.nhiem_vu_id, l.luc]));
      const het = v.filter((x) => x.trang_thai === "hoan_thanh").sort((a, b) => ((xong.get(b.id) ?? "") > (xong.get(a.id) ?? "") ? 1 : -1)), so = [...(this.s.so ?? [])].reverse(), gd = [...this.s.giao_dich].reverse(), thang = n.slice(0, 7);
      const tien = (c, t) => String(gd.filter((x) => x.chieu === c && x.luc.startsWith(t) && ["da_xac_nhan", "da_phat_sinh"].includes(x.trang_thai)).reduce((a, x) => a + x.so_tien, 0)).replace(/\B(?=(\d{3})+$)/g, "."), T = nay.getMonth() ? `${nay.getFullYear()}-${String(nay.getMonth()).padStart(2, "0")}` : `${nay.getFullYear() - 1}-12`;
      const TEN = { xong: "đã vào Excel", loi: "chưa ghi được vào Excel", rieng: "chỉ lưu trong Mây" }, hn = n.slice(0, 10), dem = (f) => mo.filter(f).length, homQua = cong(ngayCua(nay), -1), lui = iso(new Date(nay - 7 * 864e5)).slice(0, 10);
      const hoiTien = /(?<![\p{L}])(?:(?:hết|tốn|mất) bao nhiêu|chi|thu|tiền|khoản|trả|đồng|triệu|lương|mua)(?![\p{L}])/iu.test(cau), theoDA = (ds, f, ...chu) => (rieng ? ds.filter((x) => this.thuocDuAn(duAn, f(x), chu.map((c) => x[c]).join(" "))) : ds);
      const tenV = (x) => `${g(x.tieu_de)}: ${x.qua_han ? "đã quá hạn từ " + nd(x.han) : x.ten_trang_thai.toLowerCase() + (x.han ? ", hạn " + nd(x.han) : ", chưa có hạn")}${co("người giao", x.nguoi_giao === this.toi ? "là anh" : x.nguoi_giao)}${x.nguoi_lam && x.nguoi_lam !== this.toi ? co("đang chờ", x.nguoi_lam) : ""}${co("dự án", x.du_an)}, lĩnh vực ${x.ten_linh_vuc.toLowerCase()}${co("ghi chú", x.mo_ta)}`;
      const phan = (k) => `BÂY GIỜ: ${["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"][nay.getDay()]} ${nd(n)}.\n` + (rieng ? "" : `\nTỔNG HỢP\nViệc đang mở: ${mo.length}. Quá hạn: ${dem((x) => x.qua_han)}. Hạn hôm nay: ${dem((x) => x.han?.slice(0, 10) === hn)}. Chờ người khác: ${dem((x) => x.trang_thai === "cho_nguoi_khac")}. Hoàn thành hôm nay: ${het.filter((x) => xong.get(x.id)?.slice(0, 10) === hn).length}.\nKết quả đã lưu hôm nay: ${so.filter((x) => x.luc.slice(0, 10) === hn).length}, hôm qua: ${so.filter((x) => x.luc.slice(0, 10) === homQua).length}, tất cả: ${so.length}.\n` +
          (hoiTien ? `Tiền đã xác nhận: tháng này chi ${tien("chi", thang)} đồng, thu ${tien("thu", thang)} đồng; tháng trước chi ${tien("chi", T)} đồng, thu ${tien("thu", T)} đồng. Khoản chờ xác nhận: ${gd.filter((x) => x.trang_thai === "cho_xac_nhan").length}.\n` : "")) +
        muc("NHẬT KÝ DỰ ÁN trong Excel, mới nhất trước", chon(theoDA(excel, (x) => x[1], 3), (x) => x.slice(1, 4).join(" "), k(rieng ? 16 : 25), rieng ? 10 : 8), (x) => `${nd(x[0]) || "không ghi ngày"}, ${g(x[1])}, ${g(x[2])}: ${g(x[3])} (${x[4] ? "xong" : "chưa xong"})`) +
        muc("KẾT QUẢ ANH ĐÃ LƯU TRONG MÂY, mới nhất trước", chon(theoDA(so, (x) => x.du_an, "noi_dung"), (x) => [x.du_an, x.ten_muc, x.noi_dung].join(" "), k(25), 12), (x) => `lưu ngày ${nd(x.luc.slice(0, 16))}${co("dự án", x.du_an)}${co("hạng mục", x.ten_muc)}: ${g(x.noi_dung)} (${TEN[x.tt] ?? "đang chờ máy tính ghi vào Excel"})`) +
        muc("VIỆC ĐANG MỞ", chon(theoDA(mo, (x) => x.du_an, "tieu_de", "mo_ta"), (x) => [x.tieu_de, x.nguoi_giao, x.nguoi_lam, x.du_an, x.mo_ta, x.ten_linh_vuc].join(" "), k(60)), tenV) +
        muc("VIỆC ĐÃ XONG", chon(theoDA(het, (x) => x.du_an, "tieu_de"), (x) => [x.tieu_de, x.du_an, x.nguoi_giao].join(" "), k(15), 8), (x) => `${g(x.tieu_de)}: xong ngày ${nd(xong.get(x.id)?.slice(0, 10))}${co("dự án", x.du_an)}`) +
        muc("LỊCH", chon(rieng ? this.s.su_kien.filter((x) => nhac(x.tieu_de)) : this.s.su_kien.filter((x) => x.bat_dau.slice(0, 10) >= lui).sort((a, b) => (a.bat_dau < b.bat_dau ? -1 : 1)), (x) => x.tieu_de, k(30)), (x) => `${nd(x.bat_dau)}: ${g(x.tieu_de)}`) +
        (hoiTien && !rieng ? muc("THU CHI, mới nhất trước", chon(gd, (x) => x.noi_dung, k(30)), (x) => `${nd(x.luc.slice(0, 10))}, ${x.chieu} ${String(x.so_tien).replace(/\B(?=(\d{3})+$)/g, ".")} đồng: ${g(x.noi_dung)} (${{ du_kien: "dự kiến", cho_xac_nhan: "chờ xác nhận" }[x.trang_thai] ?? "đã xác nhận"})`) : "") +
        muc("GHI NHỚ CỦA ANH", chon(rieng ? this.s.ghi_nho.filter((x) => nhac(x.chu)).reverse() : [...this.s.ghi_nho].reverse(), (x) => x.chu, k(20), 10), (x) => `${g(x.chu)} (ghi ngày ${nd(x.luc.slice(0, 10))})`);
      let kq; for (const tl of [1, 0.6, 0.35, 0.2]) { kq = phan((x) => Math.max(5, Math.round(x * tl))); if (kq.length <= 9000) break; } // vừa bộ nhớ của AI trên máy tính
      return kq.slice(0, 12000);
    }
    // Đọc câu trả lời của AI: chỉ lấy chữ và mã việc có thật, AI không sửa được dữ liệu.
    docAI({ chu, cut, cau }) {
      let s = String(chu ?? "").trim(); if (/^\[GHI\]/i.test(s)) return /^(?:xóa|xoá|hủy|huỷ|bỏ|đổi|sửa|dời|đánh dấu)(?![\p{L}])/iu.test(nfc(cau ?? "")) ? { tra_loi: "Mây chưa tự xóa hay sửa được. Anh mở việc hoặc lịch đó để sửa, hoặc bấm Lưu thành việc nếu cần ghi lại.", viec: [] } : { ghi: true };
      s = s.replace(/\s*\[VI[EỆ]C\][\d, .]*/gu, "").replace(/ ?\((mã \d+), ?/gu, " (").replace(/ ?\(mã \d+\)| ?\[\d+\]/gu, "").replace(/\*\*|__|^#+\s*/gm, "").replace(/^\s*[*•-]\s+/gm, "- ").replace(/\n{3,}/g, "\n\n").trim().slice(0, 4000);
      if (!/\p{L}{2,}\s+\p{L}{2,}/u.test(s)) throw new LoiNhap("AI chưa trả lời được"); // "[L1]", dấu chấm... không phải câu trả lời
      // Thẻ việc lấy theo tên việc có trong câu trả lời, không tin mã AI đưa vì AI hay ghép nhầm mã.
      const c = ` ${kd(s)} `; return { tra_loi: s + (cut ? "…" : ""), viec: this.viec().filter((v) => kd(v.tieu_de).length > 5 && c.includes(` ${kd(v.tieu_de)} `)).slice(0, 10) };
    }
    tim(tu) {
      const x = nfc(tu).toLowerCase(), co = (...a) => a.join(" ").toLowerCase().includes(x);
      const viec = this.viec(true).filter((v) => co(v.tieu_de, v.mo_ta, v.du_an, v.nguoi_giao, v.nguoi_lam)), g = this.s.ghi_nho.filter((n) => co(n.chu)).reverse();
      return { tra_loi: `Tìm thấy ${viec.length} việc và ${g.length} ghi nhớ.`, viec: viec.slice(0, 20), ghi_nho: g.slice(0, 20) };
    }

    homNay() {
      this.kiemTongKet();
      const v = this.viec(), chac = v.filter((x) => x.trang_thai !== "cho_xac_nhan"), lam = chac.filter((x) => !["cho_nguoi_khac", "tam_hoan"].includes(x.trang_thai)), n = iso(this.nay);
      return { luc: n, so_mo: chac.length, ba_viec: lam.slice(0, 3), qua_han: chac.filter((x) => x.qua_han), sep_giao: lam.filter((x) => x.loai === "sep_giao"), cho_nguoi_khac: chac.filter((x) => x.trang_thai === "cho_nguoi_khac"),
        gia_dinh: lam.filter((x) => x.linh_vuc === "gia_dinh"), can_xac_nhan: v.filter((x) => x.trang_thai === "cho_xac_nhan"), goi_y_xong: v.filter((x) => x.goi_y_xong), can_phan_hoi: this.s.tin.filter((t) => t.loai === "can_phan_hoi" && !t.da_xu_ly).slice(-20).reverse(),
        lich: this.s.su_kien.filter((x) => x.bat_dau.slice(0, 10) === n.slice(0, 10)).sort((a, b) => (a.bat_dau < b.bat_dau ? -1 : 1)), tong_ket: this.tongKet(), he_thong: this.heThong() };
    }
    heThong() {
      const c = this.s.ch, l = c.sao_luu_cuoi || "";
      return { ban: BAN, mau: false, rieng: true, ten_toi: c.ten || "", tam_dung: !!c.tam_dung, gio_tong_ket: c.gio_tong_ket || "16:00", gio_sang: c.gio_sang || "06:00", so_tin: this.s.tin.length, sao_luu: l,
        nhac_sao_luu: this.s.viec.length + this.s.giao_dich.length + this.s.ghi_nho.length >= 5 && (!l || this.nay - new Date(l) > 7 * 864e5) };
    }
    kiemTongKet() {
      const n = iso(this.nay), ngay = n.slice(0, 10);
      if (this.s.ch.tam_dung || !this.s.ch.ten || n.slice(11, 16) < (this.s.ch.gio_tong_ket || "16:00") || this.s.tong_ket.some((t) => t.ngay === ngay)) return false;
      this.s.tong_ket.push({ ngay, mo_luc: n, tra_loi: {}, xong_luc: null });
      return true;
    }
    tongKet() {
      const t = this.s.tong_ket.filter((x) => !x.xong_luc).at(-1);
      if (!t) return null;
      const xong = new Set(this.s.lich_su.filter((l) => l.truong === "trang_thai" && l.moi === "hoan_thanh" && l.luc.slice(0, 10) === t.ngay).map((l) => l.nhiem_vu_id));
      const lam = this.viec().filter((v) => !["cho_xac_nhan", "cho_nguoi_khac", "tam_hoan"].includes(v.trang_thai)), den = lam.filter((v) => v.han && v.han.slice(0, 10) <= t.ngay);
      return { ngay: t.ngay, da_xong: this.s.viec.filter((v) => xong.has(v.id) && v.trang_thai === "hoan_thanh"), hoi_viec: den.length ? den : lam.slice(0, 5), cho_ai: this.viec().filter((v) => v.trang_thai === "cho_nguoi_khac"),
        cau_hoi: [["sep_them", "Sếp có giao thêm việc trực tiếp không?"], ["cam_ket", "Anh đã cam kết việc gì với người khác?"], ["ngay_mai", "Ngày mai có việc nào bắt buộc phải xử lý?"], ["chuan_bi", "Mây có thể chuẩn bị trước những gì?"]] };
    }
    xongTongKet(o) {
      const t = this.s.tong_ket.find((x) => x.ngay === o.ngay && !x.xong_luc), ng = "Tổng kết " + o.ngay;
      if (!t) throw new LoiNhap("Phiên tổng kết này đã đóng hoặc chưa mở");
      for (const x of o.viec || []) {
        if (x.ket_qua === "xong") this.suaViec(x.id, { trang_thai: "hoan_thanh", bang_chung: "Anh xác nhận khi tổng kết" }, ng);
        else if (x.ket_qua === "ton") this.suaViec(x.id, { ly_do_ton: nfc(x.ly_do) }, ng);
      }
      const tl = o.tra_loi || {};
      for (const [k, loai] of [["sep_them", "sep_giao"], ["cam_ket", "cam_ket"], ["ngay_mai", ""]]) for (const d of String(tl[k] || "").split(/\s*[;\n]\s*/)) {
        if (!nfc(d) || /^(không|ko|k|không có|chưa)[.!]?$/iu.test(nfc(d))) continue;
        const [han, cum] = timHan(d, this.nay);
        this.themViec({ tieu_de: tieuDe(d, cum, this.toi), han, han_goc: cum, linh_vuc: linhVuc(d, loai === "sep_giao" ? "sep" : ""), du_an: duAn(d), loai, cam_ket: +(loai === "cam_ket"), quan_trong: 3, nguoi_giao: loai === "sep_giao" ? "Sếp" : this.toi, lich_de_xuat: k === "ngay_mai" ? cong(ngayCua(this.nay), 1) : null }, ng);
      }
      t.tra_loi = Object.fromEntries(["sep_them", "cam_ket", "ngay_mai", "chuan_bi"].filter((k) => k in tl).map((k) => [k, nfc(tl[k])])); t.xong_luc = iso(this.nay);
    }

    goi(duong, o) {
      const s = this.s, m = /^viec\/(\d+)\/lich-su$/.exec(duong);
      if (m) return s.lich_su.filter((l) => l.nhiem_vu_id === +m[1]);
      const xoa = (b) => { s[b] = s[b].filter((x) => x.id !== +o.id); };
      switch (duong) {
        case "hom-nay": return this.homNay();
        case "viec": { const x = new Map(); for (const l of s.lich_su) if (l.truong === "trang_thai" && l.moi === "hoan_thanh") x.set(l.nhiem_vu_id, l.luc); return this.viec(true).map((v) => ({ ...v, xong_luc: x.get(v.id) || "" })); }
        case "lich": return { su_kien: s.su_kien.filter((x) => x.bat_dau >= iso(this.nay).slice(0, 10)).sort((a, b) => (a.bat_dau < b.bat_dau ? -1 : 1)), viec: this.viec().filter((v) => v.han && v.trang_thai !== "cho_xac_nhan") };
        case "ca-nhan": return { giao_dich: s.giao_dich.slice(-100).reverse(), ghi_nho: s.ghi_nho.slice(-200).reverse(), danh_ba: [...s.danh_ba].sort((a, b) => !!a.vai_tro - !!b.vai_tro || a.ten.localeCompare(b.ten, "vi")), he_thong: this.heThong() };
        case "noi": return this.noi(o.chu, !!o.la_viec, !!o.la_hoi);
        case "xet": return this.xet(nfc(o.chu), Array.isArray(o.dong) ? o.dong : []);
        case "ngu-canh": return { chu: this.nguCanh(nfc(o.cau), Array.isArray(o.dong) ? o.dong : [], nfc(o.truoc ?? "")) };
        case "doc-ai": return this.docAI(o);
        case "viec/sua": { const { id, ...r } = o; return this.suaViec(id, r); }
        case "nhan-hop": {
          // Từ 0.7.1 mọi việc vào thẳng danh sách, không phân biệt ai giao. Việc nhận từ bản trước được chỉnh theo một lần.
          if (!s.ch.vao_thang) {
            for (const v of s.viec) if (/^(Zalo|Outlook|Teams)$/.test(v.nguon) && !dong(v)) {
              if (v.trang_thai === "cho_xac_nhan") this.suaViec(v.id, { trang_thai: "moi" }, "Vào thẳng danh sách");
              if (v.nguon !== "Zalo" && v.linh_vuc === "ca_nhan") this.suaViec(v.id, { linh_vuc: "cong_ty" }, "Vào thẳng danh sách");
            }
            s.ch.vao_thang = true;
          }
          const da = new Set((s.da_nhan ??= [])), ds = Array.isArray(o.viec) ? o.viec : [], moi = [];
          for (const v of ds.slice(0, 200)) {
            const ten = nfc(v?.ten).slice(0, 200), nguon = ["Zalo", "Outlook", "Teams"].includes(v?.nguon) ? v.nguon : null;
            if (!ten || !nguon || typeof v.khoa !== "string" || da.has(v.khoa)) continue;
            da.add(v.khoa); s.da_nhan.push(v.khoa);
            if (this.viec().some((x) => x.tieu_de.toLowerCase() === ten.toLowerCase())) continue; // anh đã tự ghi việc này rồi
            let han = null; try { han = kiemHan(v.han); } catch {}
            const giao = v.loai === "toi_giao" || v.loai === "cho_nguoi_khac";
            moi.push(this.themViec({ tieu_de: ten, han, nguoi_giao: giao ? this.toi : nfc(v.giao).slice(0, 80), nguoi_lam: giao ? (nfc(v.giao) !== this.toi && v.loai === "cho_nguoi_khac" && nfc(v.giao).slice(0, 80)) || "người khác" : this.toi, linh_vuc: nguon !== "Zalo" && linhVuc(ten) === "ca_nhan" ? "cong_ty" : linhVuc(ten), du_an: duAn(ten), loai: ["sep_giao", "yeu_cau", "cam_ket", "mua_sam", "toi_giao"].includes(v.loai) ? v.loai : "", quan_trong: v.loai === "sep_giao" ? 3 : 2, trang_thai: giao ? "cho_nguoi_khac" : "moi", ly_do: `máy tính tìm thấy trong ${nguon}` }, nguon));
          }
          for (const x of s.so ?? []) { const k = o.da_ghi?.[x.ma]; if (typeof k === "string" && x.tt !== "xong") { x.tt = k === "xong" ? "xong" : k === "cho" ? "mo" : "loi"; x.loi = x.tt === "loi" ? k.slice(0, 200) : ""; } }
          s.da_nhan = s.da_nhan.slice(-2000); return moi.map((v) => ({ id: v.id, tieu_de: v.tieu_de, nguon: v.nguon, han: v.han }));
        }
        // Sổ lịch sử dự án: mỗi dòng là một kết quả anh ghi. Có hạng mục thì máy tính ghi vào file Excel.
        case "so": return [...(s.so ?? [])].reverse();
        case "so/cho": return (s.so ?? []).filter((x) => x.muc && ["cho", "mo"].includes(x.tt) && !(x.giu > +this.nay)).slice(0, 200).map(({ ma, muc, ngay, noi_dung, xong }) => ({ ma, muc, ngay, noi_dung, xong: !!xong }));
        case "so/ghi": {
          const v = this.lay(o.id), nd = nfc(o.noi_dung).slice(0, 3000), ngay = kiemHan(o.ngay)?.slice(0, 10) ?? iso(this.nay).slice(0, 10);
          if (!nd) throw new LoiNhap("Anh nói hoặc nhập kết quả trước khi lưu");
          if (o.muc && !/^[0-9a-f]{12}$/.test(o.muc)) throw new LoiNhap("Hạng mục không đúng");
          const truoc = { trang_thai: v.trang_thai, bang_chung: v.bang_chung, muc_excel: v.muc_excel ?? "", du_an: v.du_an };
          if (o.trang_thai && o.trang_thai !== v.trang_thai) this.suaViec(v.id, { trang_thai: o.trang_thai, ...(o.trang_thai === "hoan_thanh" && { bang_chung: nd.slice(0, 200) }) }, "Ghi kết quả");
          if (o.muc) { v.muc_excel = o.muc; v.du_an = nfc(o.du_an).slice(0, 90); }
          const x = { id: this.id(), ma: [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join(""), nhiem_vu_id: v.id, viec: v.tieu_de, luc: iso(this.nay), ngay, noi_dung: nd, xong: v.trang_thai === "hoan_thanh", muc: o.muc || "", du_an: nfc(o.du_an).slice(0, 90), ten_muc: nfc(o.ten_muc).slice(0, 160), tt: o.muc ? "cho" : "rieng", loi: "", ...(o.giu && { giu: +this.nay + GIU, truoc }) };
          (s.so ??= []).push(x); return x;
        }
        case "so/doi": { // dòng chưa ghi được thì chọn lại hạng mục, coi như dòng mới
          const x = (s.so ?? []).find((y) => y.id === +o.id); if (!x || !["loi", "rieng"].includes(x.tt) || !/^[0-9a-f]{12}$/.test(o.muc)) throw new LoiNhap("Dòng này không đổi được");
          const cu = { ma: x.ma, muc: x.muc, du_an: x.du_an, ten_muc: x.ten_muc, tt: x.tt, loi: x.loi };
          Object.assign(x, { ma: [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join(""), muc: o.muc, du_an: nfc(o.du_an).slice(0, 90), ten_muc: nfc(o.ten_muc).slice(0, 160), tt: "cho", loi: "", ...(o.giu && { giu: +this.nay + GIU, cu }) }); return x;
        }
        case "so/hoan": { // chạm nhầm hạng mục: chỉ lấy lại được khi dòng chưa gửi sang máy tính
          const i = (s.so ?? []).findIndex((y) => y.id === +o.id), x = s.so?.[i]; if (!x) throw new LoiNhap("Không có dòng này");
          if (!(x.giu > +this.nay) || x.tt !== "cho") throw new LoiNhap("Dòng đã gửi sang máy tính, không hoàn tác được nữa");
          if (x.cu) { Object.assign(x, x.cu); delete x.cu; delete x.giu; return; }
          s.so.splice(i, 1); const v = s.viec.find((y) => y.id === x.nhiem_vu_id); if (!v || !x.truoc) return;
          this.suaViec(v.id, { trang_thai: x.truoc.trang_thai, bang_chung: x.truoc.bang_chung }, "Hoàn tác"); v.muc_excel = x.truoc.muc_excel; v.du_an = x.truoc.du_an; return;
        }
        case "viec/bo-qua": return this.suaViec(o.id, { trang_thai: "da_huy" }, "Anh bỏ qua đề xuất");
        case "tong-ket": return this.xongTongKet(o);
        case "giao-dich": { const g = s.giao_dich.find((x) => x.id === +o.id); if (!g || !TIEN.includes(o.trang_thai)) throw new LoiNhap("Trạng thái không hợp lệ"); g.trang_thai = o.trang_thai; return; }
        case "giao-dich/xoa": return xoa("giao_dich");
        case "ghi-nho/xoa": return xoa("ghi_nho");
        case "lich/them": {
          const t = nfc(o.tieu_de).slice(0, 200), b = kiemHan(o.bat_dau); if (!t || !b || b.length < 11) throw new LoiNhap("Lịch cần có nội dung, ngày và giờ");
          s.su_kien.push({ id: this.id(), bat_dau: b, tieu_de: t, linh_vuc: "cong_ty" }); return;
        }
        case "lich/sua": {
          const e = s.su_kien.find((x) => x.id === +o.id), t = nfc(o.tieu_de).slice(0, 200), b = kiemHan(o.bat_dau);
          if (!e) throw new LoiNhap("Không có lịch này"); if (!t || !b?.includes("T")) throw new LoiNhap("Lịch cần có nội dung, ngày và giờ");
          e.tieu_de = t; e.bat_dau = b; return;
        }
        case "lich/xoa": return xoa("su_kien");
        case "danh-ba": { const n = s.danh_ba.find((x) => x.ten === o.ten); if (!n || !VAI.includes(o.vai_tro)) throw new LoiNhap("Vai trò không hợp lệ"); n.vai_tro = o.vai_tro; return; }
        case "da-tra-loi": { const t = s.tin.find((x) => x.id === +o.id); if (t) t.da_xu_ly = true; return; }
        case "cau-hinh":
          if ("tam_dung" in o) s.ch.tam_dung = !!o.tam_dung;
          for (const k of ["gio_tong_ket", "gio_sang"]) if (k in o) { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(o[k])) throw new LoiNhap("Giờ không đúng"); s.ch[k] = o[k]; }
          if ("da_sao_luu" in o) s.ch.sao_luu_cuoi = iso(this.nay);
          return;
        case "dat-ten": {
          const ten = nfc(o.ten).slice(0, 40), cu = this.toi;
          if (!ten) throw new LoiNhap("Anh nhập tên để Mây nhận ra việc của anh");
          for (const v of s.viec) for (const k of ["nguoi_lam", "nguoi_giao"]) if (v[k] === cu) v[k] = ten;
          s.ch.ten = ten; return;
        }
        case "dan-tin": {
          if (o.vai_tro !== undefined && !o.cua_toi_nhom) {
            const ten = nfc(o.nhom && !o.cua_toi ? o.nguoi_gui : o.hoi_thoai); if (!VAI.includes(o.vai_tro)) throw new LoiNhap("Vai trò không hợp lệ");
            const n = s.danh_ba.find((x) => x.ten === ten); if (n) n.vai_tro = o.vai_tro || n.vai_tro; else if (ten && !(o.nhom && o.cua_toi)) s.danh_ba.push({ ten, vai_tro: o.vai_tro });
          }
          return this.nhanTin({ hoi_thoai: o.hoi_thoai, nguoi_gui: o.cua_toi ? this.toi : o.nguoi_gui, chu: o.chu, cua_toi: !!o.cua_toi, nhom: !!o.nhom });
        }
        case "xuat": return { ung_dung: "may", ban: BAN, xuat_luc: iso(this.nay), du_lieu: s };
        default: throw new LoiNhap("Không có chức năng này");
      }
    }
  }

  // Tệp khôi phục có thể hỏng hoặc bị sửa: kiểm từng bảng trước khi thay dữ liệu.
  function docSaoLuu(chu) {
    let o; try { o = JSON.parse(chu); } catch { throw new LoiNhap("Tệp này không phải bản sao lưu của Mây"); }
    const d = o?.du_lieu, loi = () => { throw new LoiNhap("Bản sao lưu bị hỏng hoặc không đúng phiên bản"); };
    if (o?.ung_dung !== "may" || d?.phien !== 1 || !Number.isInteger(d.dem) || typeof d.ch !== "object" || !d.ch) loi();
    if (!BANG.every((b) => Array.isArray(d[b]) && d[b].every((x) => x && typeof x === "object"))) loi();
    const mau = new Kho(trong()).themViec({ tieu_de: "x" });
    for (const v of d.viec) { if (Object.keys(mau).some((k) => !(k in v)) || typeof v.tieu_de !== "string" || !Number.isInteger(v.id)) loi(); kiem(v); kiemHan(v.han); }
    if (!d.giao_dich.every((g) => Number.isFinite(g.so_tien) && TIEN.includes(g.trang_thai) && typeof g.luc === "string") || !d.su_kien.every((x) => typeof x.bat_dau === "string") || !d.tin.every((t) => typeof t.chu === "string" && typeof t.luc === "string")) loi();
    if (d.dem < Math.max(0, ...BANG.flatMap((b) => d[b].map((x) => x.id || 0)))) loi();
    if (d.so !== undefined && !(Array.isArray(d.so) && d.so.every((x) => x && typeof x.noi_dung === "string" && typeof x.ngay === "string" && Number.isInteger(x.id) && x.id <= d.dem))) loi();
    return { ...trong(), ...(d.so && { so: d.so }), ...Object.fromEntries(["phien", "dem", "ch", ...BANG].map((k) => [k, d[k]])) };
  }

  // Tệp lịch chuẩn iCalendar để ứng dụng Lịch của iPhone nhắc cả khi Mây đang đóng. Giờ ghi theo giờ của điện thoại.
  function taoIcs(o, nay = new Date()) {
    const chu = (s) => String(s).replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\r?\n/g, "\\n"), so = (s) => s.replace(/[-:]/g, "");
    const gap = (d) => { let r = "", n = 0; for (const c of d) { const b = new TextEncoder().encode(c).length; if (n + b > 73) { r += "\r\n "; n = 1; } r += c; n += b; } return r; };
    const gio = o.han.length > 10, d = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//May//VI", "BEGIN:VEVENT", `UID:${o.uid}`, `DTSTAMP:${nay.toISOString().replace(/[-:]|\.\d+/g, "")}`,
      gio ? `DTSTART:${so(o.han)}00` : `DTSTART;VALUE=DATE:${so(o.han)}`, gio ? "DURATION:PT15M" : "DURATION:P1D", ...(o.hang_ngay ? ["RRULE:FREQ=DAILY"] : []), `SUMMARY:${chu(o.ten)}`,
      "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${chu(o.ten)}`, `TRIGGER:${o.hang_ngay ? "PT0M" : gio ? "-PT30M" : "PT8H"}`, "END:VALARM", "END:VEVENT", "END:VCALENDAR"];
    return d.map(gap).join("\r\n") + "\r\n";
  }

  // Các lần nhắc mà app iPhone đặt sẵn với máy, để nhắc cả khi Mây đang đóng. luc là "ngày T giờ", riêng nhắc hằng ngày chỉ có "giờ".
  function lichNhac(s, nay = new Date()) {
    if (s.ch.tam_dung) return [];
    const n = iso(nay).slice(0, 16), lui = (t) => { const d = new Date(t); d.setMinutes(d.getMinutes() - 30); return iso(d).slice(0, 16); }, r = [];
    const them = (id, luc, ten, chu) => { if (luc > n) r.push({ id, luc, ten, chu }); }, truoc = (t) => (lui(t) > n ? lui(t) : t);
    for (const v of s.viec) if (v.han && !dong(v) && !["cho_xac_nhan", "tam_hoan"].includes(v.trang_thai)) {
      const chu = v.trang_thai === "cho_nguoi_khac" ? `Hỏi lại ${v.nguoi_lam}: ${v.tieu_de}` : v.tieu_de;
      if (v.han.length > 10) them(`viec-${v.id}`, truoc(v.han), `Hạn lúc ${v.han.slice(11)}`, chu); // việc chỉ có ngày nằm trong lời báo buổi sáng
    }
    for (const x of s.su_kien) them(`lich-${x.id}`, truoc(x.bat_dau), `Lịch lúc ${x.bat_dau.slice(11, 16)}`, x.tieu_de);
    r.sort((a, b) => (a.luc < b.luc ? -1 : 1));
    return [...(s.ch.ten ? [{ id: "sang", luc: s.ch.gio_sang || "06:00", ten: "Việc cần làm hôm nay", chu: "Mở Mây để xem việc cần làm" }, { id: "tong-ket", luc: s.ch.gio_tong_ket || "16:00", ten: "Báo cáo công việc", chu: "Mở Mây để xem báo cáo và chốt việc" }] : []), ...r].slice(0, 60);
  }

  // Nội dung hai lời báo hằng ngày, tính từ dữ liệu trong máy vào đúng lúc báo.
  function baoNgay(id, s, nay) {
    const hom = ngayCua(nay), k = new Kho(s, nay), mo = k.viec().filter((v) => !["cho_xac_nhan", "tam_hoan"].includes(v.trang_thai)), tre = mo.filter((v) => v.qua_han).length;
    const ke = (ds) => ds.slice(0, 5).map((v) => (v.trang_thai === "cho_nguoi_khac" ? `Hỏi lại ${v.nguoi_lam}: ` : "") + v.tieu_de + (v.han?.startsWith(hom + "T") ? ` (${v.han.slice(11)})` : "")).join("; ") + (ds.length > 5 ? `; và ${ds.length - 5} việc khác` : "");
    const them = tre ? `, ${tre} việc quá hạn` : "", cho = k.viec().filter((v) => v.trang_thai === "cho_xac_nhan"), xn = cho.length ? ` ${cho.length} việc chờ anh xác nhận: ${ke(cho)}.` : "";
    const daGhi = new Set((s.so ?? []).filter((x) => x.luc.slice(0, 10) === hom).map((x) => x.nhiem_vu_id)), da_an = mo.filter((v) => theoDoi(v) && !(v.han && v.han.slice(0, 10) <= hom));
    if (id === "sang") {
      const den = mo.filter((v) => v.han && v.han.slice(0, 10) <= hom), lich = s.su_kien.filter((x) => x.bat_dau.slice(0, 10) === hom).sort((a, b) => (a.bat_dau < b.bat_dau ? -1 : 1));
      return (den.length ? `${den.length} việc cần làm${them}: ${ke(den)}.` : `Chưa có việc nào đến hạn hôm nay, ${mo.length} việc đang mở.`) + (lich.length ? ` Lịch: ${lich.map((x) => `${x.bat_dau.slice(11, 16)} ${x.tieu_de}`).join("; ")}.` : "") + (da_an.length ? ` Đang theo dõi ${da_an.length} việc: ${ke(da_an)}.` : "") + xn;
    }
    const xong = new Set(s.lich_su.filter((l) => l.truong === "trang_thai" && l.moi === "hoan_thanh" && l.luc.slice(0, 10) === hom).map((l) => l.nhiem_vu_id)), da = s.viec.filter((v) => xong.has(v.id) && v.trang_thai === "hoan_thanh").length;
    const con = mo.filter((v) => v.han && v.han.slice(0, 10) <= hom), thieu = (s.so ?? []).length ? mo.filter((v) => theoDoi(v) && !daGhi.has(v.id)).length : 0;
    return `Đã xong ${da} việc, còn ${mo.length} việc đang mở${them}.` + (con.length ? ` Chưa xong hôm nay: ${ke(con)}.` : "") + (thieu ? ` ${thieu} việc chưa ghi kết quả hôm nay.` : "") + xn + " Mở Mây để chốt.";
  }

  // Khi bị đánh thức đúng giờ: những lời nhắc rơi vào phút này; nếu tin tới trễ thì lấy trong một giờ vừa qua.
  function denGio(s, nay = new Date()) {
    const n = iso(nay).slice(0, 16), tu = (phut) => { const d = new Date(nay); d.setMinutes(d.getMinutes() - phut - 1); return d; };
    const loc = (phut) => { const d = tu(phut), dau = iso(d).slice(0, 16); return lichNhac(s, d).map((x) => (x.luc.length > 5 ? x : { ...x, luc: n.slice(0, 11) + x.luc, chu: baoNgay(x.id, s, nay) })).filter((x) => x.luc > dau && x.luc <= n); };
    const gan = loc(1); return gan.length ? gan : loc(60);
  }

  if (typeof module !== "undefined") { module.exports = { Kho, trong, docSaoLuu, taoIcs, lichNhac, denGio, LoiNhap }; return; }

  // ---------- IndexedDB ----------
  let moDb;
  const db = () => (moDb ??= new Promise((ok, loi) => {
    const r = indexedDB.open("may", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kho");
    r.onsuccess = () => { r.result.onclose = () => { moDb = null; }; ok(r.result); };
    r.onerror = () => { moDb = null; loi(new Error("Không mở được bộ nhớ của điện thoại")); };
  }));
  // App iPhone giữ thêm một bản dữ liệu ngoài IndexedDB. Nếu IndexedDB trống thì lấy lại từ bản đó trước khi làm việc khác.
  let dau;
  const sanSang = () => (dau ??= (async () => {
    if (!window.MayApp) return;
    let co; await ghi((s, truoc) => { co = !!truoc; return { s: truoc }; });
    const c = co ? null : await MayApp.docBanGiu();
    if (c) { const s = docSaoLuu(c); await ghi(() => ({ s })); }
  })().catch((e) => { dau = null; throw e; }));
  // Lần lượt từng lần một, để bản ghi sau không bị bản ghi trước đè lên.
  const NHAC = window.MayApp ?? window.MayNhac; let hang = Promise.resolve();
  const baoApp = (s, doi) => (hang = hang.then(async () => { if (doi && window.MayApp) await MayApp.giu(JSON.stringify({ ung_dung: "may", ban: BAN, du_lieu: s })); await NHAC.nhac(lichNhac(s)); }).catch((e) => dispatchEvent(new CustomEvent("may-loi", { detail: String(e?.message || e) }))));
  async function giaoDich(f) { await sanSang(); return ghi(f); }
  async function ghi(f) {
    const d = await db();
    return new Promise((ok, loi) => {
      const t = d.transaction("kho", "readwrite"), k = t.objectStore("kho"), r = k.get("chinh"); let kq, sai, moi;
      r.onsuccess = () => { try { const truoc = r.result, s = truoc ? structuredClone(truoc) : trong(); const x = f(s, truoc); kq = structuredClone(x.tra) ?? { ok: true }; if (JSON.stringify(x.s) !== JSON.stringify(truoc)) k.put((moi = x.s), "chinh"); } catch (e) { sai = e; t.abort(); } };
      t.oncomplete = () => { if (moi && NHAC) baoApp(moi, true); ok(kq); };
      t.onabort = () => loi(sai ?? new Error(t.error?.name === "QuotaExceededError" ? "Điện thoại hết chỗ lưu, việc vừa rồi chưa được ghi" : "Chưa ghi được, anh thử lại"));
    });
  }
  window.May = {
    goi: (duong, o = {}) => giaoDich((s) => ({ tra: new Kho(s).goi(duong, o), s })),
    // Ngăn nhỏ cạnh dữ liệu chính, không nằm trong tệp sao lưu.
    ngan: async (ten, gt) => { const d = await db(); return new Promise((ok, loi) => { const t = d.transaction("kho", gt === undefined ? "readonly" : "readwrite"), k = t.objectStore("kho"), r = gt === undefined ? k.get("ngan:" + ten) : k.put(gt, "ngan:" + ten); t.oncomplete = () => ok(r.result); t.onabort = () => loi(new Error("Chưa ghi được, anh thử lại")); }); },
    khoiPhuc: (chu) => { const moi = docSaoLuu(chu); return giaoDich(() => ({ s: moi })); }, docSaoLuu, taoIcs, lichNhac, thuDenGio: denGio,
    datLaiNhac: () => giaoDich((s) => ({ tra: s, s })).then((s) => { baoApp(s, false); return hang; }),
    denGio: () => giaoDich((s) => ({ tra: denGio(s), s })),
  };
})();
