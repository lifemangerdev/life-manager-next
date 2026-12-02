import AppKit
import WebKit

final class LifeManagerSync: NSObject, WKScriptMessageHandlerWithReply, WKNavigationDelegate, NSWindowDelegate {
    private let host = "life-manager-next.vercel.app"
    private let snapshot: () -> [String: Any]
    private var window: NSWindow?
    private var webView: WKWebView?

    init(snapshot: @escaping () -> [String: Any]) {
        self.snapshot = snapshot
        super.init()
    }

    func resume() {
        if UserDefaults.standard.bool(forKey: "openedLifeManager") { prepare() }
    }

    func show() {
        UserDefaults.standard.set(true, forKey: "openedLifeManager")
        prepare()
        if let webView, webView.url == nil, !webView.isLoading { load(webView) }
        NSApp.activate(ignoringOtherApps: true)
        window?.makeKeyAndOrderFront(nil)
    }

    private func prepare() {
        guard webView == nil else { return }
        let configuration = WKWebViewConfiguration()
        configuration.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "lifeManagerMacUsage")
        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = self

        let window = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 1100, height: 760),
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered,
            defer: false
        )
        window.title = "Life Manager"
        window.contentView = webView
        window.delegate = self
        window.center()
        self.window = window
        self.webView = webView
        load(webView)
    }

    private func load(_ webView: WKWebView) {
        if let url = URL(string: "https://\(host)/time-tracker?tab=app-usage") {
            webView.load(URLRequest(url: url))
        }
    }

    func windowShouldClose(_ sender: NSWindow) -> Bool {
        sender.orderOut(nil)
        return false
    }

    func refresh() {
        guard let webView, !webView.isLoading else { return }
        guard let url = webView.url else { load(webView); return }
        guard isLifeManager(url) else { return }
        webView.evaluateJavaScript("window.dispatchEvent(new Event('lifemanager:mac-usage-refresh'))")
    }

    private func isLifeManager(_ url: URL) -> Bool {
        url.scheme == "https" && url.host == host && (url.port == nil || url.port == 443)
    }

    func userContentController(
        _ userContentController: WKUserContentController,
        didReceive message: WKScriptMessage,
        replyHandler: @escaping (Any?, String?) -> Void
    ) {
        let origin = message.frameInfo.securityOrigin
        guard message.frameInfo.isMainFrame, origin.protocol == "https", origin.host == host,
              origin.port == 0 || origin.port == 443, message.body as? String == "snapshot" else {
            replyHandler(nil, "Invalid Life Manager usage request.")
            return
        }
        replyHandler(snapshot(), nil)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.reload()
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        if isLifeManager(url) {
            if action.targetFrame == nil {
                webView.load(action.request)
                decisionHandler(.cancel)
            } else {
                decisionHandler(.allow)
            }
            return
        }
        if action.navigationType == .linkActivated, url.scheme == "https" || url.scheme == "http" {
            NSWorkspace.shared.open(url)
        }
        decisionHandler(.cancel)
    }
}
