// Native macOS window for Larp Code. It runs start.sh (which starts or reuses the
// local server and prints its loopback address) and shows that page in WebKit.
// Build with desktop/mac/build.sh.
import Cocoa
import WebKit

final class App: NSObject, NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate, NSWindowDelegate {
 var window: NSWindow!
 var web: WKWebView!
 var popups: [NSWindow] = []
 let config = WKWebViewConfiguration()

 func applicationDidFinishLaunching(_ note: Notification) {
  buildMenu()
  config.preferences.isElementFullscreenEnabled = true
  config.preferences.javaScriptCanOpenWindowsAutomatically = true
  config.mediaTypesRequiringUserActionForPlayback = []
  config.websiteDataStore = .default()
  web = WKWebView(frame: .zero, configuration: config)
  web.uiDelegate = self
  web.navigationDelegate = self
  web.allowsBackForwardNavigationGestures = false
  if #available(macOS 13.3, *) { web.isInspectable = true }
  window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1440, height: 900),
   styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView], backing: .buffered, defer: false)
  window.title = "Larp Code"
  window.titlebarAppearsTransparent = true
  window.backgroundColor = NSColor(red: 0.055, green: 0.063, blue: 0.075, alpha: 1)
  window.appearance = NSAppearance(named: .darkAqua)
  window.contentView = web
  window.setFrameAutosaveName("LarpCodeMain")
  window.center()
  window.delegate = self
  window.makeKeyAndOrderFront(nil)
  web.loadHTMLString("<body style='background:#0e1013;color:#8b93a0;font:14px -apple-system;display:grid;place-items:center;height:100vh;margin:0'>Starting Larp Code…</body>", baseURL: nil)
  NSApp.activate(ignoringOtherApps: true)
  start()
 }

 func start() {
  let script = Bundle.main.path(forResource: "start", ofType: "sh")!
  DispatchQueue.global().async {
   let p = Process(), out = Pipe()
   p.executableURL = URL(fileURLWithPath: "/bin/sh")
   p.arguments = [script]
   p.standardOutput = out
   p.standardError = FileHandle.nullDevice
   var text = ""
   do { try p.run(); p.waitUntilExit(); text = String(data: out.fileHandleForReading.readDataToEndOfFile(), encoding: .utf8) ?? "" } catch {}
   let line = text.split(separator: "\n").last.map(String.init)?.trimmingCharacters(in: .whitespaces) ?? ""
   DispatchQueue.main.async {
    if let url = URL(string: line), url.scheme == "http", ["127.0.0.1", "localhost"].contains(url.host ?? "") {
     self.web.load(URLRequest(url: url))
    } else {
     let alert = NSAlert()
     alert.messageText = "Larp Code could not start"
     alert.informativeText = "See ~/Library/Logs/Larp Code.log"
     alert.runModal()
     NSApp.terminate(nil)
    }
   }
  }
 }

 static func local(_ url: URL?) -> Bool {
  guard let u = url else { return false }
  return u.scheme == "about" || u.scheme == "blob" || u.scheme == "data" || ((u.scheme == "http") && ["127.0.0.1", "localhost", "[::1]", "::1"].contains(u.host ?? ""))
 }

 // Local pages stay in the app; anything else opens in the default browser.
 func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
  if action.targetFrame?.isMainFrame == false || App.local(action.request.url) { return decisionHandler(.allow) }
  if let url = action.request.url { NSWorkspace.shared.open(url) }
  decisionHandler(.cancel)
 }

 // window.open: the floating game preview opens as its own native window.
 func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
  guard App.local(action.request.url) else {
   if let url = action.request.url { NSWorkspace.shared.open(url) }
   return nil
  }
  let w = CGFloat(truncating: windowFeatures.width ?? 720), h = CGFloat(truncating: windowFeatures.height ?? 420)
  let child = WKWebView(frame: .zero, configuration: configuration)
  child.uiDelegate = self
  child.navigationDelegate = self
  let win = NSWindow(contentRect: NSRect(x: 0, y: 0, width: w, height: h), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
  win.title = "Game preview · Larp Code"
  win.appearance = NSAppearance(named: .darkAqua)
  win.contentView = child
  win.isReleasedWhenClosed = false
  win.level = .floating
  win.center()
  win.makeKeyAndOrderFront(nil)
  popups.append(win)
  return child
 }

 func webViewDidClose(_ webView: WKWebView) {
  if let win = popups.first(where: { $0.contentView === webView }) { win.close(); popups.removeAll { $0 === win } }
 }

 // Dictation and window sharing ask the OS; the page is always our own loopback server.
 @available(macOS 12.0, *)
 func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
  decisionHandler(["127.0.0.1", "localhost"].contains(origin.host) ? .grant : .deny)
 }

 func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
  let panel = NSOpenPanel()
  panel.allowsMultipleSelection = parameters.allowsMultipleSelection
  panel.canChooseDirectories = parameters.allowsDirectories
  panel.beginSheetModal(for: webView.window ?? window) { completionHandler($0 == .OK ? panel.urls : nil) }
 }

 func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
  let a = NSAlert(); a.messageText = message; a.runModal(); completionHandler()
 }

 func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
  let a = NSAlert(); a.messageText = message; a.addButton(withTitle: "OK"); a.addButton(withTitle: "Cancel")
  completionHandler(a.runModal() == .alertFirstButtonReturn)
 }

 func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }

 func applicationShouldTerminateAfterLastWindowClosed(_ app: NSApplication) -> Bool { true }

 func buildMenu() {
  let main = NSMenu()
  func menu(_ title: String, _ items: [NSMenuItem]) {
   let item = NSMenuItem(); let sub = NSMenu(title: title)
   items.forEach(sub.addItem); item.submenu = sub; main.addItem(item)
  }
  func it(_ t: String, _ a: Selector?, _ k: String, _ mods: NSEvent.ModifierFlags = .command) -> NSMenuItem {
   let i = NSMenuItem(title: t, action: a, keyEquivalent: k); i.keyEquivalentModifierMask = mods; return i
  }
  menu("Larp Code", [it("Hide Larp Code", #selector(NSApplication.hide(_:)), "h"), .separator(), it("Quit Larp Code", #selector(NSApplication.terminate(_:)), "q")])
  menu("Edit", [it("Undo", Selector(("undo:")), "z"), it("Redo", Selector(("redo:")), "z", [.command, .shift]), .separator(),
   it("Cut", #selector(NSText.cut(_:)), "x"), it("Copy", #selector(NSText.copy(_:)), "c"), it("Paste", #selector(NSText.paste(_:)), "v"), it("Select All", #selector(NSText.selectAll(_:)), "a")])
  menu("View", [it("Reload", #selector(reload), "r"), it("Actual Size", #selector(zoomReset), "0"), it("Zoom In", #selector(zoomIn), "="), it("Zoom Out", #selector(zoomOut), "-"), .separator(),
   it("Enter Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f", [.command, .control])])
  menu("Window", [it("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m"), it("Close", #selector(NSWindow.performClose(_:)), "w")])
  NSApp.mainMenu = main
 }
 @objc func reload() { web.reload() }
 @objc func zoomReset() { web.pageZoom = 1 }
 @objc func zoomIn() { web.pageZoom = min(web.pageZoom + 0.1, 2) }
 @objc func zoomOut() { web.pageZoom = max(web.pageZoom - 0.1, 0.5) }
}

let app = NSApplication.shared
let delegate = App()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()
