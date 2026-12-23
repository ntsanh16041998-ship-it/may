"use strict";
// Cầu nối giữa giao diện và phần iPhone (App.swift). Chỉ có trong app iPhone, bản Safari không nạp tệp này.
window.MayApp = (() => {
  const goi = (viec, o = {}) => window.webkit.messageHandlers.may.postMessage({ viec, ...o });
  return {
    chiaSe: (ten, chu) => goi("chia_se", { ten, chu }),
    dan: () => goi("dan"),
    docBanGiu: () => goi("doc_ban_giu"),
    giu: (chu) => goi("giu", { chu }),
    nhac: (ds) => goi("nhac", { ds }),
    xinNhac: () => goi("xin_nhac"),
    trangThaiNhac: () => goi("trang_thai_nhac"),
    moCaiDat: () => goi("mo_cai_dat"),
  };
})();
