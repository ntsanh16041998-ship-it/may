"use strict";
// Bản JavaScript của 04_may_core/phan_tich.py, cho kết quả giống hệt (10_kiem_thu/so_khop_pwa.py đối chiếu hai bản).
// Sửa quy tắc thì sửa cả hai tệp. Nội dung tin chỉ là dữ liệu; hàm ở đây chỉ trả về đề xuất.
(() => {
  // \w của JavaScript không hiểu tiếng Việt, nên đổi sang nhóm ký tự Unicode.
  const rx = (s, co = "iu") => new RegExp(s.replace(/\[([^\]]*)\]/g, (m) => m.replaceAll("\\w", "\\p{L}\\p{N}_")).replaceAll("\\w", "[\\p{L}\\p{N}_]"), co);
  const R = String.raw, thoat = (s) => s.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");
  const nfc = (s) => String(s ?? "").normalize("NFC").replace(/\s+/g, " ").trim();
  const DT = "kiểm tra|rà soát|gửi|làm|soạn|lập|chuẩn bị|hoàn thành|hoàn thiện|xem|duyệt|chỉnh|sửa|cập nhật|mua|gọi|nộp|in|ký|trình|báo cáo|đặt|họp|liên hệ|tổng hợp|đón|đóng|trả|thanh toán|nhắc|viết|đọc|tìm|mang|lấy|chuyển|phối hợp|theo dõi|xử lý|bổ sung|scan|photo";
  const DT_ = rx(R`(?<!\w)(${DT})(?!\w)`), NHO = rx(R`(?<!\w)(giúp|giùm|dùm|hộ|nhớ|nhé|nha|nghen|cần phải|yêu cầu|đề nghị|vui lòng)(?!\w)`);
  const XONG = rx(R`(?<!\w)(rồi|xong)(?!\w)|(?<!\w)đã (?=\w)`), GAP = rx(R`(?<!\w)(gấp|khẩn|ngay|càng sớm càng tốt|asap)(?!\w)`);
  const THU = { hai: 0, 2: 0, ba: 1, 3: 1, tư: 2, 4: 2, năm: 3, 5: 3, sáu: 4, 6: 4, bảy: 5, bẩy: 5, 7: 5 };
  const p2 = (n) => String(n).padStart(2, "0");
  const ngayCua = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const utc = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  const cong = (s, n) => new Date(utc(s) + n * 864e5).toISOString().slice(0, 10);
  const hopLe = (y, t, d) => { const x = new Date(Date.UTC(y, t - 1, d)); return x.getUTCFullYear() === y && x.getUTCMonth() === t - 1 && x.getUTCDate() === d ? x.toISOString().slice(0, 10) : null; };
  const BUOI = "(?:(?:sáng|trưa|chiều|tối) )?";

  function timHan(chu, luc) {
    const s = nfc(chu), hom = ngayCua(luc), thu = (luc.getDay() + 6) % 7;
    let ngay = null, m = null;
    const t = (mau, co) => (m = rx(mau, co).exec(s));
    if (t(R`(?<![\d/])(\d{1,2})[/\-](\d{1,2})(?:[/\-](\d{4}))?(?![\d/])`)) {
      const nam = +hom.slice(0, 4);
      ngay = hopLe(m[3] ? +m[3] : nam, +m[2], +m[1]);
      if (ngay && !m[3] && (utc(hom) - utc(ngay)) / 864e5 > 180) ngay = hopLe(nam + 1, +m[2], +m[1]);
    } else if (t(R`${BUOI}(?<!\w)thứ (hai|ba|tư|năm|sáu|bảy|bẩy|[2-7])(?!\w)( tuần (?:sau|tới))?`)) {
      const lech = THU[m[1].toLowerCase()] - thu; ngay = cong(hom, m[2] ? lech + 7 : (lech + 7) % 7);
    } else if (t(R`${BUOI}(?<!\w)chủ nhật(?!\w)( tuần (?:sau|tới))?`)) ngay = cong(hom, 6 - thu + (m[1] ? 7 : 0));
    else if (t(R`${BUOI}(?<!\w)(ngày kia|ngày mốt|mốt)(?!\w)`)) ngay = cong(hom, 2);
    else if (t(R`(?<!\w)(?:[Ss]áng|[Tt]rưa|[Cc]hiều|[Tt]ối|[Nn]gày) mai(?!\w)`, "u") || t(R`(?<!\w)mai(?!\w)`, "u") || t(R`^Mai(?= (?:em|anh|chị|mình|tôi|sếp|họp|gửi|nhớ)(?!\w))`, "u")) ngay = cong(hom, 1);
    else if (t(R`(?<!\w)(hôm nay|(?:sáng|trưa|chiều|tối) nay|trong ngày)(?!\w)`)) ngay = hom;
    else if (t(R`(?<!\w)ngày (\d{1,2})(?!\d|[/\-])`)) for (let k = 0; k < 62; k++) if (+cong(hom, k).slice(8) === +m[1]) { ngay = cong(hom, k); break; }
    const cum = ngay && m ? m[0] : "";
    const g = rx(R`(?<![\w/])(\d{1,2})(?:h|:| giờ ?)(\d{2})?(?!\d)(?: ?(sáng|trưa|chiều|tối))?`).exec(s);
    if (g && +g[1] < 24 && +(g[2] || 0) < 60) {
      let gio = +g[1];
      if ((gio < 12 && ["chiều", "tối"].includes((g[3] || "").toLowerCase())) || (gio < 7 && /chiều|tối/iu.test(cum))) gio += 12;
      if (!ngay && rx(R`(trước|lúc|đến|vào|hạn)\s+` + thoat(g[0])).test(s)) ngay = hom;
      if (ngay) return [`${ngay}T${p2(gio % 24)}:${p2(+(g[2] || 0))}`, nfc(`${cum} ${g[0]}`)];
    }
    return ngay ? [ngay, cum] : [null, ""];
  }

  function timTien(chu) {
    const m = rx(R`(?<![\w.,])(\d+(?:[.,]\d+)*)\s*(tỷ|tỉ|triệu|tr|nghìn|ngàn|k|đồng|đ|vnd|vnđ)(\d)?(?!\w)`).exec(nfc(chu));
    if (!m) return null;
    const he = { tỷ: 1e9, tỉ: 1e9, triệu: 1e6, tr: 1e6, nghìn: 1e3, ngàn: 1e3, k: 1e3 }[m[2].toLowerCase()] || 1;
    let v;
    if (/^\d{1,3}([.,]\d{3})+$/.test(m[1])) v = +m[1].replace(/[.,]/g, "");
    else { v = Number(m[1].replaceAll(",", ".")); if (!Number.isFinite(v)) return null; }
    return Math.round(v * he + (m[3] && he > 1000 ? (+m[3] * he) / 10 : 0));
  }

  function linhVuc(chu, vai = "") {
    const s = nfc(chu).toLowerCase();
    for (const [lv, mau] of [["suc_khoe", "khám|thuốc|bệnh viện|bác sĩ|tiêm|nha sĩ"], ["tai_chinh", "thanh toán|hóa đơn|tiền điện|tiền nước|học phí|chuyển khoản|khoản vay|trả nợ|tiền nhà"],
      ["du_an", "dự án|hồ sơ|bản vẽ|thẩm định|dự toán|gói thầu|công trình|kcn"]]) if (rx(R`(?<!\w)(${mau})(?!\w)`, "u").test(s)) return lv;
    if (vai === "gia_dinh" || rx(R`(?<!\w)(vợ|chồng|đón con|cho con|bố|mẹ|sữa|đi chợ|sinh nhật)(?!\w)`, "u").test(s)) return "gia_dinh";
    if (vai === "sep" || vai === "dong_nghiep" || rx(R`(?<!\w)(báo cáo|công văn|tờ trình|sếp|phòng|cuộc họp)(?!\w)`, "u").test(s)) return "cong_ty";
    return "ca_nhan";
  }
  const duAn = (chu) => rx(R`(?<!\w)[Dd]ự án ((?:[A-ZĐ0-9][\w.\-]*)(?: [A-ZĐ0-9][\w.\-]*)*)`, "u").exec(nfc(chu))?.[1] ?? "";

  function tieuDe(chu, cum, toi) {
    let s = nfc(chu);
    s = s.replace(rx(`^(?:@?${thoat(toi)}|anh|em|chị)(?: ơi)?[,:]?\\s+(?=\\w)`), "");
    if (cum) s = s.replace(rx(`(?:trước |vào |trong |hạn )?${thoat(cum)}(?: về)?[,]?`), "");
    s = s.replace(rx(R`(?<!\w)(giúp|giùm|dùm|hộ) (anh|em|chị|mình|tôi|sếp)(?!\w)`, "giu"), "");
    s = nfc(s).replace(/^\s*(?:(?:(?:sáng|trưa|chiều|tối) )?về nhớ|sẽ|nhớ|vui lòng|cần)\s+/iu, "");
    s = nfc(s).replace(/\s+([,.;!?])/gu, "$1");
    s = nfc(nfc(s).replace(/[\s,]*(nhé|nha|ạ|nghen|với)?[\s.!,]*$/iu, ""));
    return s ? [...(s[0].toUpperCase() + s.slice(1))].slice(0, 140).join("") : nfc(chu).slice(0, 140);
  }

  function goiTen(s) {
    const m = rx(R`^@?((?:\p{Lu}\w*)(?: \p{Lu}\w*)*)(?: ơi)?[,:]? (?=(?:nhớ |giúp |cần |sẽ |phải )?(?:${DT})(?!\w))`, "u").exec(s);
    if (!m || rx(`^(?:${DT}|em|anh|chị|mọi người|cả nhà|mai|sáng|trưa|chiều|tối|hôm nay|nhờ|nhớ|tờ|hồ sơ|bản|bản vẽ|việc|file|sếp|vợ|chồng|bố|mẹ|con|cuộc)$`).test(m[1])) return "";
    return m[1].toLowerCase();
  }

  function phanTich(chu, luc, cuaToi, vai, nhom, tenToi) {
    const s = nfc(chu), toi = nfc(tenToi).toLowerCase(), [han, cum] = timHan(s, luc);
    const HOI = rx(R`\?\s*$|(?<!\w)(chưa|không|ko|hả|sao|khi nào|bao giờ|mấy giờ)( (em|anh|chị|${thoat(toi)}|vậy|ạ|nhỉ))*\s*[?.!]*$`);
    const kq = { loai: "khong_can", do_chac: 0.9, tieu_de: tieuDe(s, cum, toi), han, han_goc: cum, linh_vuc: linhVuc(s, vai), du_an: duAn(s), gap: GAP.test(s), ly_do: "" };
    const ra = (loai, do_chac, ly_do) => Object.assign(kq, { loai, do_chac, ly_do });
    if (!s) return ra("khong_can", 1, "tin trống");
    const coDt = DT_.test(s), coNho = NHO.test(s), ten = goiTen(s);
    if (cuaToi) {
      if (coDt && XONG.test(s) && !rx(R`(?<!\w)sẽ(?!\w)`).test(s)) return ra("bao_xong", 0.6, "anh báo đã làm xong, cần anh xác nhận để đóng việc");
      if (HOI.test(s)) return ra("khong_can", 0.8, "anh đang hỏi");
      if (rx(R`(?<!\w)(em|anh|mình|tôi|để em|để anh) (sẽ|xin phép)(?!\w)`).test(s) || (coDt && rx(R`(?<!\w)sẽ(?!\w)`).test(s))) return ra("cam_ket", 0.85, "anh nói sẽ làm");
      if (ten && ten !== toi && coDt) return ra("toi_giao", 0.85, "anh gọi tên người khác và giao việc");
      if (rx(R`^em (?:\w+ ){1,2}?(?:cho )?anh(?!\w)`).test(s) && coDt) {
        if (vai === "sep") return ra("cam_ket", 0.85, "anh xưng em với sếp và hẹn gửi");
        return ra("toi_giao", ["dong_nghiep", "gia_dinh"].includes(vai) ? 0.85 : 0.7, "câu 'em ... anh' là lời anh giao việc" + (vai ? "" : "; chưa biết vai trò người nhận nên cần anh xác nhận"));
      }
      if (coDt && coNho) return ra("toi_giao", 0.65, "anh nhờ người khác, câu chưa đủ rõ");
      if (coDt && han) return ra("cam_ket", 0.6, "có việc và có hạn nhưng chưa rõ ai làm");
      return ra("khong_can", 0.8, "không thấy việc cần làm");
    }
    if (ten && ten !== toi && !ten.endsWith(" " + toi)) return ra("khong_can", 0.85, "việc giao cho người khác, không phải anh");
    const goiToi = rx(R`(?<!\w)@?${thoat(toi)}(?!\w)`).test(s);
    if (HOI.test(s) && !(coNho && coDt && !s.endsWith("?"))) return nhom && !goiToi ? ra("khong_can", 0.7, "câu hỏi chung trong nhóm") : ra("can_phan_hoi", 0.8, "người gửi đang hỏi, cần anh trả lời");
    if (!coDt || (XONG.test(s) && !coNho) || rx(R`(?<!\w)đã (?=\w).*(?<!\w)(?:rồi|xong)(?: (?:nhé|nha|ạ|nghen|anh|em|chị))*[\s.!]*$`).test(s)) return ra("khong_can", 0.8, "không thấy việc cần làm");
    if (rx(R`^(?:để )?(?:em|anh|chị|mình|tôi) (?:sẽ|đang)(?!\w)`).test(s)) return ra("khong_can", 0.75, "người gửi nói việc của họ");
    const ho = vai === "sep" ? "anh|chị" : "em|mình|tôi";
    if (!rx(R`(?<!\w)(giúp|giùm|dùm|hộ|nhớ)(?!\w)`).test(s) && rx(R`^(?:[\w ]*(?:mai|nay|mốt|thứ \w+|chủ nhật) )?(?:${ho}) (?:${DT})(?!\w)`).test(s)) return ra("khong_can", 0.75, "người gửi nói việc của họ");
    if (nhom && !goiToi) return coNho ? ra("yeu_cau", 0.4, "việc giao chung trong nhóm, chưa rõ ai làm") : ra("khong_can", 0.7, "trao đổi chung trong nhóm");
    if (rx(R`(?<!\w)mua(?!\w)`).test(s) && ["gia_dinh", ""].includes(vai) && coNho) return ra("mua_sam", vai ? 0.85 : 0.7, "nhờ mua đồ");
    if (vai === "sep") return ra("sep_giao", coNho || goiToi || han ? 0.9 : 0.65, "sếp giao việc");
    if (coNho || goiToi) return ra("yeu_cau", vai ? 0.82 : 0.65, "người khác nhờ anh" + (vai ? "" : "; chưa biết người này là ai"));
    return han ? ra("yeu_cau", 0.5, "có vẻ là việc nhưng chưa rõ") : ra("khong_can", 0.6, "không thấy lời nhờ rõ ràng");
  }

  const BO = new Set(["và", "cho", "của", "anh", "em", "giúp", "nhé", "các", "lại"]);
  function giongNhau(a, b) {
    const [x, y] = [a, b].map((t) => new Set((nfc(t).toLowerCase().match(rx(R`\w+`, "gu")) || []).filter((w) => !BO.has(w))));
    if (!x.size || !y.size) return 0;
    const c = [...x].filter((w) => y.has(w)).length;
    return c / (x.size + y.size - c);
  }
  const GI = rx(R`(?<!\w)(?:(?:việc|lịch|có|làm|họp|mua|là|cần|kế hoạch) gì(?! (?:đó|đấy)(?!\w))|(?:việc|lịch|cuộc họp) nào|(?:mấy|bao nhiêu) (?:việc|lịch|cuộc họp))(?!\w)`, "u"), NEO = rx(R`(?<!\w)(?:(?<!làm )việc|lịch|kế hoạch|tình hình|cần làm)(?!\w)`, "u"), KHAC = rx(R`^(?:hỏi|nhắc|nhờ|bảo|gửi|kiểm tra|rà soát|soạn|lập|chuẩn bị|hoàn thành|hoàn thiện|duyệt|chỉnh|sửa|cập nhật|gọi|nộp|in|ký|trình|báo cáo|đặt|viết|đọc|chuyển|xử lý|bổ sung|theo dõi)(?!\w)`, "u"), DUOI = rx(R`(?<!\w)(?:không|ko|chưa)$`, "u");
  const TU = new Set("xem cho tôi anh mình mây em các những danh sách mục việc công lịch họp kế hoạch tình hình cần phải làm đang mở còn của có là ơi trong ngày hết tất cả tuần tháng này sau tới quá trễ hạn chờ ai phản hồi người khác sếp giao đi chợ mua".split(" ")), LOAI_HOI = [["qua_han", /quá hạn|trễ hạn/u], ["cho", /chờ ai|đang chờ|chờ phản hồi|chờ người khác/u], ["sep", /sếp giao/u], ["mua", /mua gì|đi chợ|danh sách mua/u]];
  // Hỏi về các dòng kết quả đã lưu, đã ghi vào Excel.
  const LUU = rx(R`(?<!\w)(?:lưu|ghi)(?!\w)(?! (?:chú|nhớ|âm)(?!\w))`, "u"), NOI_LUU = rx(R`(?<!\w)(?:excel|ctda|lịch sử|kết quả|dòng)(?!\w)`, "u"), HOI_LUU = rx(R`(?<!\w)(?:gì(?! (?:đó|đấy)(?!\w))|nào|mấy|bao nhiêu)(?!\w)|(?<!\w)(?:chưa|không|ko)$`, "u"), XEM_LUU = rx(R`^(?:xem |cho tôi |các |những )*(?:dòng|lịch sử|kết quả|việc)(?: \w+)? (?:đã|vừa|mới) (?:lưu|ghi)(?!\w)`, "u"), TU_HOI = new Set("gì nào mấy bao nhiêu không ko chưa cuộc gấp rồi nữa được xong quan trọng ưu tiên nhất và hay sắp đến với hôm nay".split(" "));
  // Anh đang hỏi Mây hay đang ghi việc. Trả về [loại câu hỏi, ngày được hỏi]; loại rỗng nghĩa là việc cần ghi.
  function cauHoi(chu, luc) {
    const s = nfc(chu), [han, cum] = timHan(s, luc), khong = () => (s.endsWith("?") ? ["khac", null] : ["", null]);
    let t = nfc(s.toLowerCase().replace(/[?!.,]+/g, " "));
    if (!/(?:việc|lịch|cuộc họp) nào$/u.test(t)) t = t.replace(/( (?:vậy|ạ|nhỉ|thế|nào|đi|nhé))+$/u, "");
    const con = cum ? nfc(t.replace(cum.toLowerCase(), " ")) : t;
    if (KHAC.test(con) || KHAC.test(t)) return khong();
    if ((LUU.test(t) && HOI_LUU.test(t) && (NOI_LUU.test(t) || /(?:vừa|mới|đã) (?:lưu|ghi)/u.test(t))) || XEM_LUU.test(t)) {
      const lui = /hôm kia/u.test(t) ? -2 : /hôm qua/u.test(t) ? -1 : 0; return ["so", lui ? cong(ngayCua(luc), lui) : han?.slice(0, 10) ?? null];
    }
    const neo = NEO.test(t), loai = LOAI_HOI.find(([, m]) => m.test(t))?.[0] ?? "", hoi = GI.test(t) || (neo && DUOI.test(t));
    const gon = !(han ?? "").includes("T") && con.split(" ").every((w) => !w || TU.has(w)) && (neo || (!!loai && !(loai === "mua" && han)) || !con);
    if (!hoi && !gon) return khong();
    if (loai) return [loai, null];
    if (!con.split(" ").every((w) => !w || TU.has(w) || TU_HOI.has(w))) return ["khac", null]; // có chữ ngoài các câu đã hiểu thì không đoán là hỏi việc hôm nay
    if (!han && rx(R`(?<!\w)(?:tất cả|đang mở|tuần|tháng)(?!\w)`, "u").test(t)) return ["mo", null];
    return ["ngay", (han ?? ngayCua(luc)).slice(0, 10)];
  }
  const PT = { nfc, cauHoi, timHan, timTien, linhVuc, duAn, tieuDe, phanTich, giongNhau, ngayCua, cong };
  if (typeof module !== "undefined") module.exports = PT; else window.MayPT = PT;
})();
