import UIKit
import WebKit
import SafariServices
import Security
import Capacitor
import ImageIO
import PhotosUI
import UniformTypeIdentifiers

private final class TrendyNativeHandler: NSObject, WKScriptMessageHandler, UIPrintInteractionControllerDelegate, PHPickerViewControllerDelegate, UIAdaptivePresentationControllerDelegate {
    private weak var host: UIViewController?

    init(host: UIViewController) {
        self.host = host
        super.init()
    }

    private func sanitizeFilename(_ raw: String?) -> String {
        let base = (raw ?? "trendy-studio-file").trimmingCharacters(in: .whitespacesAndNewlines)
        let allowed = CharacterSet(charactersIn: "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._-")
        let cleaned = String(base.unicodeScalars.map { allowed.contains($0) ? Character($0) : "_" })
        if cleaned.isEmpty || cleaned.hasPrefix(".") {
            return "trendy-studio-file"
        }
        return cleaned
    }

    private func reply(webView: WKWebView?, id: String, ok: Bool, location: String = "", error: String = "", cancelled: Bool = false, image: String = "") {
        guard let webView = webView else { return }
        var payload: [String: Any] = ["id": id, "ok": ok, "cancelled": cancelled]
        if !location.isEmpty { payload["location"] = location }
        if !error.isEmpty { payload["error"] = error }
        if !image.isEmpty { payload["image"] = image }
        guard let jsonData = try? JSONSerialization.data(withJSONObject: payload, options: []),
              let json = String(data: jsonData, encoding: .utf8) else { return }
        DispatchQueue.main.async {
            webView.evaluateJavaScript(
                "window.dispatchEvent(new CustomEvent('trendy-native-save-result', { detail: \(json) }));",
                completionHandler: nil
            )
        }
    }

    private func presentShare(url: URL, cleanupUrl: URL?, id: String, webView: WKWebView?) {
        DispatchQueue.main.async { [weak self] in
            guard let presenter = self?.topPresenter() else {
                if let cleanupUrl = cleanupUrl { try? FileManager.default.removeItem(at: cleanupUrl) }
                self?.reply(webView: webView, id: id, ok: false, error: "Could not open Share sheet.")
                return
            }
            let activity = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            if let popover = activity.popoverPresentationController {
                popover.sourceView = presenter.view
                popover.sourceRect = CGRect(x: presenter.view.bounds.midX, y: presenter.view.bounds.midY, width: 1, height: 1)
                popover.permittedArrowDirections = []
            }
            activity.completionWithItemsHandler = { [weak self] _, completed, _, err in
                if let cleanupUrl = cleanupUrl {
                    try? FileManager.default.removeItem(at: cleanupUrl)
                }
                if let err = err {
                    self?.reply(webView: webView, id: id, ok: false, error: err.localizedDescription)
                } else if completed {
                    self?.reply(webView: webView, id: id, ok: true, location: "Share sheet")
                } else {
                    self?.reply(webView: webView, id: id, ok: false, cancelled: true)
                }
            }
            presenter.present(activity, animated: true, completion: nil)
        }
    }

    // The photo library alone. The web page's own file button would also offer a camera without the face frame.
    private var picking: (id: String, webView: WKWebView)?
    private func pickPhoto(id: String, webView: WKWebView?) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self, let webView = webView, let presenter = self.topPresenter() else { return }
            guard self.picking == nil else {
                self.reply(webView: webView, id: id, ok: false, cancelled: true)
                return
            }
            var config = PHPickerConfiguration()
            config.filter = .images
            config.selectionLimit = 1
            let picker = PHPickerViewController(configuration: config)
            picker.delegate = self
            self.picking = (id, webView)
            presenter.present(picker, animated: true)
            picker.presentationController?.delegate = self
        }
    }
    func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
        guard let job = picking else { return }
        picking = nil
        reply(webView: job.webView, id: job.id, ok: false, cancelled: true)
    }
    func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
        picker.dismiss(animated: true)
        guard let job = picking else { return }
        picking = nil
        guard let provider = results.first?.itemProvider else {
            reply(webView: job.webView, id: job.id, ok: false, cancelled: true)
            return
        }
        provider.loadDataRepresentation(forTypeIdentifier: UTType.image.identifier) { [weak self] data, _ in
            // Upright and not larger than needed, so a very big photo cannot fill the memory.
            let options: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: 3600]
            guard let data = data, let source = CGImageSourceCreateWithData(data as CFData, nil),
                  let picture = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary),
                  let jpeg = UIImage(cgImage: picture).jpegData(compressionQuality: 0.94) else {
                self?.reply(webView: job.webView, id: job.id, ok: false, error: "Could not read that photo.")
                return
            }
            self?.reply(webView: job.webView, id: job.id, ok: true, image: jpeg.base64EncodedString())
        }
    }

    private var printPageSize = CGSize(width: 595, height: 842)
    func printInteractionController(_ controller: UIPrintInteractionController, choosePaper papers: [UIPrintPaper]) -> UIPrintPaper {
        UIPrintPaper.bestPaper(forPageSize: printPageSize, withPapersFrom: papers)
    }

    private func topPresenter() -> UIViewController? {
        var vc = host
        while let presented = vc?.presentedViewController {
            vc = presented
        }
        return vc
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any],
              let action = body["action"] as? String else { return }
        let id = (body["id"] as? String) ?? ""
        let webView = message.webView

        if action == "saveFile" {
            guard let base64 = body["base64"] as? String, !base64.isEmpty,
                  let data = Data(base64Encoded: base64, options: .ignoreUnknownCharacters) else {
                reply(webView: webView, id: id, ok: false, error: "Invalid file data.")
                return
            }
            let safeName = sanitizeFilename(body["filename"] as? String)
            let tempDir = FileManager.default.temporaryDirectory.appendingPathComponent("trendy-exports", isDirectory: true)
            let targetUrl = tempDir.appendingPathComponent(safeName)
            do {
                try FileManager.default.createDirectory(at: tempDir, withIntermediateDirectories: true, attributes: nil)
                if FileManager.default.fileExists(atPath: targetUrl.path) {
                    try FileManager.default.removeItem(at: targetUrl)
                }
                try data.write(to: targetUrl, options: .atomic)
                presentShare(url: targetUrl, cleanupUrl: targetUrl, id: id, webView: webView)
            } catch {
                reply(webView: webView, id: id, ok: false, error: error.localizedDescription)
            }
            return
        }

        if action == "pickPhoto" {
            pickPhoto(id: id, webView: webView)
            return
        }

        if action == "getDeviceId" {
            let service = "app.trendyshop.studio.device"
            let account = "launch-pass-id"
            let query: [String: Any] = [
                kSecClass as String: kSecClassGenericPassword,
                kSecAttrService as String: service,
                kSecAttrAccount as String: account,
                kSecReturnData as String: true,
                kSecMatchLimit as String: kSecMatchLimitOne,
            ]
            var item: CFTypeRef?
            let existingStatus = SecItemCopyMatching(query as CFDictionary, &item)
            if existingStatus == errSecSuccess,
               let data = item as? Data,
               let saved = String(data: data, encoding: .utf8),
               !saved.isEmpty {
                reply(webView: webView, id: id, ok: true, location: saved)
                return
            }
            let generated = "ios-" + UUID().uuidString.replacingOccurrences(of: "-", with: "").lowercased()
            if let data = generated.data(using: .utf8) {
                let attrs: [String: Any] = [
                    kSecClass as String: kSecClassGenericPassword,
                    kSecAttrService as String: service,
                    kSecAttrAccount as String: account,
                    kSecValueData as String: data,
                    kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
                ]
                SecItemDelete(query as CFDictionary)
                SecItemAdd(attrs as CFDictionary, nil)
            }
            reply(webView: webView, id: id, ok: true, location: generated)
            return
        }

        if action == "openTranslateWeb" {
            let rawUrl = ((body["url"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            guard rawUrl.hasPrefix("https://trendyshop.app/translate/"),
                  let url = URL(string: rawUrl) else {
                reply(webView: webView, id: id, ok: false, error: "Disallowed URL.")
                return
            }
            DispatchQueue.main.async { [weak self] in
                guard let presenter = self?.topPresenter() else {
                    self?.reply(webView: webView, id: id, ok: false, error: "Could not open Live Translate.")
                    return
                }
                let config = SFSafariViewController.Configuration()
                config.entersReaderIfAvailable = false
                config.barCollapsingEnabled = true
                let safari = SFSafariViewController(url: url, configuration: config)
                safari.preferredBarTintColor = UIColor(red: 15.0/255.0, green: 23.0/255.0, blue: 42.0/255.0, alpha: 1.0)
                safari.preferredControlTintColor = .white
                safari.dismissButtonStyle = .close
                presenter.present(safari, animated: true) {
                    self?.reply(webView: webView, id: id, ok: true, location: "safari-view")
                }
            }
            return
        }

        // One finished PDF page, printed on paper of the same size.
        if action == "printFile" {
            guard let base64 = body["base64"] as? String, let data = Data(base64Encoded: base64, options: .ignoreUnknownCharacters),
                  UIPrintInteractionController.canPrint(data) else {
                reply(webView: webView, id: id, ok: false, error: "Invalid file data.")
                return
            }
            let jobName = (body["jobName"] as? String) ?? "Trendy Studio"
            DispatchQueue.main.async { [weak self] in
                let controller = UIPrintInteractionController.shared
                let info = UIPrintInfo(dictionary: nil)
                info.jobName = jobName
                info.outputType = .photo
                if let page = CGDataProvider(data: data as CFData).flatMap({ CGPDFDocument($0) })?.page(at: 1) {
                    let box = page.getBoxRect(.mediaBox)
                    info.orientation = box.width > box.height ? .landscape : .portrait
                    self?.printPageSize = CGSize(width: min(box.width, box.height), height: max(box.width, box.height))
                }
                controller.printInfo = info
                controller.printFormatter = nil
                controller.printingItem = data
                controller.delegate = self
                let done: UIPrintInteractionController.CompletionHandler = { [weak self] _, finished, error in
                    if finished { self?.reply(webView: webView, id: id, ok: true, location: "Printer") }
                    else if let error = error { self?.reply(webView: webView, id: id, ok: false, error: error.localizedDescription) }
                    else { self?.reply(webView: webView, id: id, ok: false, cancelled: true) }
                }
                if UIDevice.current.userInterfaceIdiom == .pad, let presenter = self?.topPresenter() {
                    controller.present(from: CGRect(x: presenter.view.bounds.midX, y: presenter.view.bounds.midY, width: 1, height: 1), in: presenter.view, animated: true, completionHandler: done)
                } else {
                    controller.present(animated: true, completionHandler: done)
                }
            }
            return
        }

        if action == "printPage" {
            let jobName = ((body["jobName"] as? String) ?? "Trendy Studio").trimmingCharacters(in: .whitespacesAndNewlines)
            DispatchQueue.main.async { [weak self] in
                guard let webView = webView else {
                    self?.reply(webView: nil, id: id, ok: false, error: "Print view unavailable.")
                    return
                }
                let controller = UIPrintInteractionController.shared
                let info = UIPrintInfo(dictionary: nil)
                info.jobName = jobName.isEmpty ? "Trendy Studio" : jobName
                info.outputType = .general
                controller.printInfo = info
                controller.printingItem = nil
                controller.delegate = nil
                controller.printFormatter = webView.viewPrintFormatter()
                if UIDevice.current.userInterfaceIdiom == .pad, let presenter = self?.topPresenter() {
                    let rect = CGRect(x: presenter.view.bounds.midX, y: presenter.view.bounds.midY, width: 1, height: 1)
                    controller.present(from: rect, in: presenter.view, animated: true, completionHandler: nil)
                } else {
                    controller.present(animated: true, completionHandler: nil)
                }
            }
            return
        }

        if action == "saveBundledFile" {
            guard let rawPath = body["path"] as? String else {
                reply(webView: webView, id: id, ok: false, error: "Missing file path.")
                return
            }
            let trimmed = rawPath.trimmingCharacters(in: .whitespacesAndNewlines)
                .trimmingCharacters(in: CharacterSet(charactersIn: "/"))
            if trimmed.isEmpty || trimmed.contains("..") {
                reply(webView: webView, id: id, ok: false, error: "Invalid file path.")
                return
            }
            let nsPath = trimmed as NSString
            let dir = nsPath.deletingLastPathComponent
            let file = nsPath.lastPathComponent as NSString
            let name = file.deletingPathExtension
            let ext = file.pathExtension
            let subdir = dir.isEmpty ? "public" : "public/\(dir)"
            guard let bundleUrl = Bundle.main.url(forResource: name, withExtension: ext.isEmpty ? nil : ext, subdirectory: subdir) else {
                reply(webView: webView, id: id, ok: false, error: "Bundled file not found.")
                return
            }
            let safeName = sanitizeFilename((body["filename"] as? String) ?? (file as String))
            let tempDir = FileManager.default.temporaryDirectory.appendingPathComponent("trendy-exports", isDirectory: true)
            let targetUrl = tempDir.appendingPathComponent(safeName)
            do {
                try FileManager.default.createDirectory(at: tempDir, withIntermediateDirectories: true, attributes: nil)
                if FileManager.default.fileExists(atPath: targetUrl.path) {
                    try FileManager.default.removeItem(at: targetUrl)
                }
                try FileManager.default.copyItem(at: bundleUrl, to: targetUrl)
                presentShare(url: targetUrl, cleanupUrl: targetUrl, id: id, webView: webView)
            } catch {
                reply(webView: webView, id: id, ok: false, error: error.localizedDescription)
            }
        }
    }
}

final class TrendyBridgeViewController: CAPBridgeViewController {
    private var nativeHandler: TrendyNativeHandler?

    // Capacitor swaps in its own userContentController after webViewConfiguration(for:),
    // so a handler added there never reaches the page. Add it once the web view exists.
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        guard let controller = webView?.configuration.userContentController else { return }
        let handler = TrendyNativeHandler(host: self)
        nativeHandler = handler
        controller.removeScriptMessageHandler(forName: "TrendyNative")
        controller.add(handler, name: "TrendyNative")
    }

    deinit {
        webView?.configuration.userContentController.removeScriptMessageHandler(forName: "TrendyNative")
    }
}

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        let bridgeVC = TrendyBridgeViewController()
        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = bridgeVC
        window?.makeKeyAndVisible()

        // Ensure smooth native vertical scrolling inside WKWebView on iOS Simulator & devices.
        DispatchQueue.main.async {
            if let sv = bridgeVC.webView?.scrollView {
                sv.isScrollEnabled = true
                sv.bounces = true
                sv.alwaysBounceVertical = true
                sv.contentInsetAdjustmentBehavior = .never
            }
        }

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
