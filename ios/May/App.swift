import SwiftUI
import UserNotifications
import WebKit

// Vỏ iPhone của Mây: hiện giao diện nằm sẵn trong app, giữ một bản dữ liệu dự phòng và đặt nhắc giờ.
// Không có lệnh nào gửi dữ liệu ra mạng.

@main
struct MayApp: App {
    var body: some Scene {
        WindowGroup { TrangMay().ignoresSafeArea() }
    }
}

struct TrangMay: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> ManHinh { ManHinh() }
    func updateUIViewController(_ v: ManHinh, context: Context) {}
}

final class ManHinh: UIViewController {
    private var web: WKWebView!
    private let trang = URL(string: "may://app/index.html")!

    override func viewDidLoad() {
        super.viewDidLoad()
        let nen = UIColor { $0.userInterfaceStyle == .dark ? UIColor(red: 0.071, green: 0.090, blue: 0.082, alpha: 1) : UIColor(red: 0.957, green: 0.965, blue: 0.961, alpha: 1) }
        view.backgroundColor = nen
        UNUserNotificationCenter.current().delegate = self

        let c = WKWebViewConfiguration()
        c.setURLSchemeHandler(TepTrongApp(), forURLScheme: "may")
        c.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "may")
        web = WKWebView(frame: view.bounds, configuration: c)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.navigationDelegate = self
        web.isOpaque = false
        web.backgroundColor = nen
        web.scrollView.backgroundColor = nen
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.allowsLinkPreview = false
        if #available(iOS 26.0, *) { web.scrollView.topEdgeEffect.isHidden = true; web.scrollView.bottomEdgeEffect.isHidden = true } // không làm mờ chữ sát mép
        view.addSubview(web)

        #if DEBUG
        if ProcessInfo.processInfo.arguments.contains("-soDo") { // hiện số đo khung nhìn để soi lỗi bàn phím trên máy mô phỏng
            Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { _ in
                Task { @MainActor in self.web.evaluateJavaScript("noi(['ih',innerHeight,'ch',document.documentElement.clientHeight,'vh',Math.round(vv.height),'ot',Math.round(vv.offsetTop),'pt',Math.round(vv.pageTop),'sy',Math.round(scrollY),'kb',document.documentElement.style.getPropertyValue('--kb'),'day',Math.round(document.querySelector('#duoi').getBoundingClientRect().bottom)].join(' '))") }
            }
        }
        // Chỉ dùng khi thử: giả lập iPhone làm mất dữ liệu của phần giao diện.
        if ProcessInfo.processInfo.arguments.contains("-xoaDuLieuWeb") {
            WKWebsiteDataStore.default().removeData(ofTypes: WKWebsiteDataStore.allWebsiteDataTypes(), modifiedSince: .distantPast) { self.web.load(URLRequest(url: self.trang)) }
            return
        }
        #endif
        web.load(URLRequest(url: trang))
    }

    // MARK: Bản dữ liệu dự phòng trong app
    private func tepGiu() throws -> URL {
        let d = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
        return d.appendingPathComponent("may_du_lieu.json")
    }
    private func docBanGiu() throws -> Any {
        let u = try tepGiu()
        return FileManager.default.fileExists(atPath: u.path) ? try String(contentsOf: u, encoding: .utf8) : NSNull()
    }

    // MARK: Nhắc giờ
    private func datNhac(_ ds: [[String: Any]]) async throws -> Int {
        let tt = UNUserNotificationCenter.current()
        tt.removeAllPendingNotificationRequests()
        for d in ds.prefix(60) { // iPhone chỉ giữ 64 nhắc cho mỗi app
            guard let id = d["id"] as? String, let luc = d["luc"] as? String else { continue }
            let so = luc.split(whereSeparator: { "-T:".contains($0) }).compactMap { Int($0) }
            var t = DateComponents()
            if so.count == 5 { (t.year, t.month, t.day, t.hour, t.minute) = (so[0], so[1], so[2], so[3], so[4]) }
            else if so.count == 2 { (t.hour, t.minute) = (so[0], so[1]) }
            else { continue }
            let n = UNMutableNotificationContent()
            n.title = d["ten"] as? String ?? "Mây"
            n.body = d["chu"] as? String ?? ""
            n.sound = .default
            try await tt.add(UNNotificationRequest(identifier: id, content: n, trigger: UNCalendarNotificationTrigger(dateMatching: t, repeats: so.count == 2)))
        }
        return await tt.pendingNotificationRequests().count
    }
    private func trangThaiNhac() async -> [String: Any] {
        let tt = UNUserNotificationCenter.current(), s = await tt.notificationSettings().authorizationStatus
        return ["quyen": s == .notDetermined ? "chua_hoi" : s == .denied ? "tat" : "bat", "so": await tt.pendingNotificationRequests().count]
    }

    // MARK: Chia sẻ tệp
    private func chiaSe(_ ten: String, _ chu: String) async throws -> Bool {
        let thu = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: thu, withIntermediateDirectories: true)
        let u = thu.appendingPathComponent((ten as NSString).lastPathComponent)
        try chu.write(to: u, atomically: true, encoding: .utf8)
        defer { try? FileManager.default.removeItem(at: thu) }
        return try await withCheckedThrowingContinuation { ok in
            let v = UIActivityViewController(activityItems: [u], applicationActivities: nil)
            v.completionWithItemsHandler = { _, xong, _, loi in
                if let loi { ok.resume(throwing: loi) } else { ok.resume(returning: xong) }
            }
            v.popoverPresentationController?.sourceView = view
            v.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.maxY - 80, width: 1, height: 1)
            present(v, animated: true)
        }
    }

    private func xuLy(_ o: [String: Any]) async throws -> Any {
        switch o["viec"] as? String {
        case "doc_ban_giu": return try docBanGiu()
        case "giu":
            try Data((o["chu"] as? String ?? "").utf8).write(to: tepGiu(), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            return true
        case "nhac": return try await datNhac(o["ds"] as? [[String: Any]] ?? [])
        case "xin_nhac":
            _ = try await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])
            return await trangThaiNhac()
        case "trang_thai_nhac": return await trangThaiNhac()
        case "mo_cai_dat":
            if let u = URL(string: UIApplication.openSettingsURLString) { await UIApplication.shared.open(u) }
            return true
        case "dan": return UIPasteboard.general.string ?? ""
        case "chia_se": return try await chiaSe(o["ten"] as? String ?? "may.json", o["chu"] as? String ?? "")
        default: throw CocoaError(.featureUnsupported)
        }
    }
}

extension ManHinh: WKScriptMessageHandlerWithReply {
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage, replyHandler tra: @escaping @MainActor @Sendable (Any?, String?) -> Void) {
        guard m.frameInfo.isMainFrame, m.frameInfo.securityOrigin.protocol == "may", let o = m.body as? [String: Any] else { return tra(nil, "Không được phép") }
        Task { @MainActor in
            do { tra(try await xuLy(o), nil) } catch { tra(nil, "iPhone báo lỗi: \(error.localizedDescription)") }
        }
    }
}

extension ManHinh: WKNavigationDelegate {
    // Chỉ mở trang nằm trong app.
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping @MainActor @Sendable (WKNavigationActionPolicy) -> Void) {
        decisionHandler(a.request.url?.scheme == "may" ? .allow : .cancel)
    }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { w.load(URLRequest(url: trang)) }
}

extension ManHinh: UNUserNotificationCenterDelegate {
    nonisolated func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification) async -> UNNotificationPresentationOptions { [.banner, .list, .sound] }
}

/// Trả các tệp giao diện nằm trong app cho địa chỉ may://app/...
final class TepTrongApp: NSObject, WKURLSchemeHandler {
    private let loai = ["html": "text/html", "js": "text/javascript", "png": "image/png"]
    func webView(_ w: WKWebView, start t: any WKURLSchemeTask) {
        guard let u = t.request.url, let l = loai[u.pathExtension],
              let p = Bundle.main.url(forResource: u.lastPathComponent, withExtension: nil, subdirectory: "web"), let d = try? Data(contentsOf: p),
              let r = HTTPURLResponse(url: u, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": l + (l.hasPrefix("text") ? "; charset=utf-8" : ""), "Content-Length": String(d.count), "Cache-Control": "no-store"])
        else { return t.didFailWithError(URLError(.fileDoesNotExist)) }
        t.didReceive(r); t.didReceive(d); t.didFinish()
    }
    func webView(_ w: WKWebView, stop t: any WKURLSchemeTask) {}
}
