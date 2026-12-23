import XCTest

// Chạy app thật trên iPhone mô phỏng bằng dữ liệu giả, theo đúng thao tác tay.
final class MayUITests: XCTestCase {
    let app = XCUIApplication(), nha = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    override func setUp() { continueAfterFailure = false; app.terminate() }

    func anh(_ ten: String) {
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = ten; a.lifetime = .keepAlways; add(a)
    }
    func co(_ chu: String, _ cho: TimeInterval = 15, _ dong: UInt = #line) {
        let q = app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@ OR value CONTAINS %@", chu, chu)).firstMatch
        if !q.waitForExistence(timeout: cho) { anh("loi_\(dong)"); XCTFail("Không thấy: \(chu)", line: dong) }
    }
    func moMuc(_ ten: String, _ dong: UInt = #line) {
        let b = app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", ten)).firstMatch
        if !b.waitForExistence(timeout: 15) { anh("loi_\(dong)"); XCTFail("Không có mục: \(ten)", line: dong) }
        b.tap()
    }
    func bam(_ ten: String, _ dong: UInt = #line) {
        let b = app.webViews.buttons.matching(NSPredicate(format: "label == %@", ten)).firstMatch
        if !b.waitForExistence(timeout: 15) { anh("loi_\(dong)"); XCTFail("Không có nút: \(ten)", line: dong) }
        b.tap()
    }
    func dongYHeThong(_ cac: [String], _ cho: TimeInterval = 10) {
        let b = nha.buttons.matching(NSPredicate(format: "label IN %@", cac)).firstMatch
        if b.waitForExistence(timeout: cho) { b.tap() }
    }
    func nhap(_ chu: String) {
        let o = app.webViews.textFields["Nhập nhanh cho Mây"]
        XCTAssertTrue(o.waitForExistence(timeout: 15)); o.tap(); o.typeText(chu)
    }

    func testBanPhim() throws {
        app.launchArguments = ["-soDo"]; app.launch()
        let ten = app.webViews.textFields["Tên người khác hay gọi anh"].firstMatch
        if ten.waitForExistence(timeout: 40) { ten.tap(); ten.typeText("Thử"); bam("Bắt đầu"); dongYHeThong(["Allow", "Cho phép"]) }
        co("anh Thử")
        for i in 1...9 { nhap("việc giả số \(i)"); if i == 1 { sleep(2); anh("20_so_do_trang_ngan") }; bam("Gửi"); co("Mây đã thêm việc") }
        bam("Hôm nay"); sleep(2); anh("21_so_do_khong_phim")
        nhap("x"); sleep(2); anh("22_so_do_trang_dai")
        app.webViews.firstMatch.swipeUp(); sleep(2); anh("23_so_do_cuon")
    }

    func testDungNhuThat() throws {
        app.launch()
        co("Chào anh, tôi là Mây", 60); anh("01_chao")
        let ten = app.webViews.textFields.firstMatch
        ten.tap(); ten.typeText("Thử"); bam("Bắt đầu")
        dongYHeThong(["Allow", "Cho phép"])
        co("anh Thử"); anh("02_hom_nay_trong")

        // Nhập việc, ô nhập phải nằm trên bàn phím
        nhap("gửi báo cáo tuần lúc 9h ngày mai")
        let o = app.webViews.textFields["Nhập nhanh cho Mây"], phim = app.keyboards.firstMatch
        XCTAssertTrue(phim.waitForExistence(timeout: 10)); sleep(1); anh("03_ban_phim")
        XCTAssertLessThanOrEqual(o.frame.maxY, phim.frame.minY + 1, "Bàn phím che ô nhập")
        XCTAssertGreaterThan(o.frame.maxY, phim.frame.minY - 140, "Ô nhập cách bàn phím quá xa")
        bam("Gửi"); co("Mây đã thêm việc"); anh("04_tra_loi")
        nhap("họp giao ban 14h ngày mai"); bam("Gửi"); co("Mây đã thêm lịch")
        bam("Hôm nay"); co("Gửi báo cáo tuần"); anh("05_hom_nay")

        // Hộp sửa việc
        app.webViews.buttons.matching(NSPredicate(format: "label CONTAINS 'Gửi báo cáo tuần' AND NOT label BEGINSWITH 'Đánh dấu'")).firstMatch.tap()
        co("Lưu"); sleep(1); anh("06_sua_viec"); bam("Đóng")

        // Dán tin nhắn từ bộ nhớ tạm
        UIPasteboard.general.string = "Em gửi anh bản vẽ khối A trước 16h ngày mai nhé"
        bam("Dán tin nhắn"); bam("Dán từ bộ nhớ tạm")
        dongYHeThong(["Allow Paste", "Cho phép dán"])
        co("bản vẽ khối A"); sleep(1); anh("07_dan_tin"); bam("Đóng"); co("Đóng lần nữa để bỏ"); bam("Đóng")

        // Nhắc giờ (hai việc vừa nhập và hai báo cáo hằng ngày) và sao lưu
        bam("Cá nhân"); anh("08_ca_nhan"); moMuc("Nhắc việc"); co("Đang hẹn 4 lần nhắc"); anh("08_nhac_viec")
        bam("Cá nhân"); moMuc("Sao lưu và khôi phục")
        bam("Sao lưu")
        XCTAssertTrue(app.otherElements["ActivityListView"].waitForExistence(timeout: 20) || app.navigationBars["UIActivityContentView"].waitForExistence(timeout: 5), "Không mở bảng chia sẻ")
        sleep(1); anh("09_sao_luu")

        // Tắt hẳn rồi mở lại, dữ liệu còn nguyên
        app.terminate(); app.launch(); co("Gửi báo cáo tuần", 30)
        // iPhone làm mất dữ liệu giao diện thì lấy lại từ bản dự phòng
        app.terminate(); app.launchArguments = ["-xoaDuLieuWeb"]; app.launch(); co("Gửi báo cáo tuần", 30); anh("10_lay_lai")
        app.terminate(); app.launchArguments = []; app.launch(); co("Gửi báo cáo tuần", 30)

        // Nhắc thật khi app đã tắt
        let f = DateFormatter(); f.dateFormat = "HH:mm"; f.locale = Locale(identifier: "en_US_POSIX")
        nhap("gọi thử điện thoại lúc \(f.string(from: Date().addingTimeInterval(130))) hôm nay"); bam("Gửi"); co("Mây đã thêm việc"); sleep(2)
        app.terminate()
        let tb = nha.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS[c] 'gọi thử điện thoại'")).firstMatch
        XCTAssertTrue(tb.waitForExistence(timeout: 170), "Không thấy nhắc khi app đã tắt"); anh("11_nhac")
    }
}
