// Native macOS window for Stream Code. It runs start.sh (which starts or reuses the
// local server and prints its loopback address) and shows that page in WebKit.
// Build with desktop/mac/build.sh.
import Cocoa
import WebKit

final class App: NSObject, NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate, NSWindowDelegate {
 var window: NSWindow!
 var web: WKWebView!
 var studioPort: Int?
 var popups: [NSWindow] = []
 lazy var config = WKWebViewConfiguration()

 // WebKit namespaces the persistent site data by bundle ID. Copy it before
 // constructing a configuration, which may create an empty store of its own.
 func importProfile() throws {
  let legacy = "local.larpcode.app"
  let manager = FileManager.default
  let library = try manager.url(for: .libraryDirectory, in: .userDomainMask, appropriateFor: nil, create: false)
  let webKit = library.appendingPathComponent("WebKit", isDirectory: true)
  let source = webKit.appendingPathComponent(legacy, isDirectory: true)
  let target = webKit.appendingPathComponent("local.streamcode.app", isDirectory: true)
  guard !manager.fileExists(atPath: target.path), manager.fileExists(atPath: source.path) else { return }
  guard NSRunningApplication.runningApplications(withBundleIdentifier: legacy).isEmpty else {
   throw CocoaError(.fileWriteFileExists, userInfo: [NSLocalizedDescriptionKey: "Save your work and quit the previous app before importing its settings."])
  }
  let staging = webKit.appendingPathComponent(".streamcode-" + UUID().uuidString, isDirectory: true)
  defer { try? manager.removeItem(at: staging) }
  try manager.copyItem(at: source, to: staging)
  try manager.moveItem(at: staging, to: target)
  let defaults = UserDefaults.standard
  if defaults.object(forKey: "NSWindow Frame StreamCodeMain") == nil,
     let frame = defaults.persistentDomain(forName: legacy)?["NSWindow Frame LarpCodeMain"] as? String {
   defaults.set(frame, forKey: "NSWindow Frame StreamCodeMain")
  }
 }

 func applicationDidFinishLaunching(_ note: Notification) {
  buildMenu()
  do { try importProfile() } catch {
   let alert = NSAlert()
   alert.messageText = "Stream Code could not import the previous browser settings"
   alert.informativeText = error.localizedDescription
   alert.runModal()
   NSApp.terminate(nil)
   return
  }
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
   styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
  window.title = "Stream Code"
  window.collectionBehavior = [.fullScreenPrimary]
  window.isReleasedWhenClosed = false
  window.backgroundColor = NSColor(red: 0.055, green: 0.063, blue: 0.075, alpha: 1)
  window.appearance = NSAppearance(named: .darkAqua)
  window.contentView = web
  window.center()
  window.setFrameAutosaveName("StreamCodeMain")
  window.delegate = self
  window.makeKeyAndOrderFront(nil)
  web.loadHTMLString("<body style='background:#0e1013;color:#8b93a0;font:14px -apple-system;display:grid;place-items:center;height:100vh;margin:0'>Starting Stream Code…</body>", baseURL: nil)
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
    if let url = URL(string: line), url.scheme == "http", url.host == "127.0.0.1",
       let port = url.port, (1024...65535).contains(port), url.user == nil, url.password == nil {
     self.studioPort = port
     self.web.load(URLRequest(url: url))
    } else {
     let alert = NSAlert()
     alert.messageText = "Stream Code could not start"
     alert.informativeText = "See ~/Library/Logs/StreamCode.log"
     alert.runModal()
     NSApp.terminate(nil)
    }
   }
  }
 }

 // The game runs on another loopback port. Only the Studio top frame may
 // present a file picker, request recording permissions or open the player.
 func isStudio(_ url: URL?) -> Bool {
  guard let u = url, let port = studioPort else { return false }
  return u.scheme == "http" && u.host == "127.0.0.1" && u.port == port && u.user == nil && u.password == nil
 }

 func isWorkspace(_ view: WKWebView, _ frame: WKFrameInfo) -> Bool {
  view === web && frame.isMainFrame && isStudio(view.url) && isStudio(frame.request.url)
 }

 func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
  let url = action.request.url
  if action.targetFrame?.isMainFrame == false || isStudio(url) || url?.absoluteString == "about:blank" {
   return decisionHandler(.allow)
  }
  if isWorkspace(webView, action.sourceFrame), let url = url, ["https", "http"].contains(url.scheme ?? "") {
   NSWorkspace.shared.open(url)
  }
  decisionHandler(.cancel)
 }

 // window.open: the floating game preview opens as its own native window.
 func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
  guard isWorkspace(webView, action.sourceFrame), let url = action.request.url else { return nil }
  guard isStudio(url), url.path == "/preview", UUID(uuidString: url.fragment ?? "") != nil else {
   // Replay, screenshots, account and documentation links use a normal browser.
   if ["https", "http"].contains(url.scheme ?? "") { NSWorkspace.shared.open(url) }
   return nil
  }
  let w = CGFloat(truncating: windowFeatures.width ?? 720), h = CGFloat(truncating: windowFeatures.height ?? 420)
  let child = WKWebView(frame: .zero, configuration: configuration)
  child.uiDelegate = self
  child.navigationDelegate = self
  let win = NSWindow(contentRect: NSRect(x: 0, y: 0, width: w, height: h), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
  win.title = "Game preview · Stream Code"
  win.appearance = NSAppearance(named: .darkAqua)
  win.contentView = child
  win.isReleasedWhenClosed = false
  win.delegate = self
  win.collectionBehavior = [.fullScreenAuxiliary]
  win.level = .floating
  win.center()
  win.makeKeyAndOrderFront(nil)
  popups.append(win)
  return child
 }

 func webViewDidClose(_ webView: WKWebView) {
  popups.first(where: { $0.contentView === webView })?.close()
 }

 func windowWillClose(_ notification: Notification) {
  guard let win = notification.object as? NSWindow else { return }
  if win === window {
   for popup in popups { popup.close() }
  } else if let player = win.contentView as? WKWebView {
   popups.removeAll { $0 === win }
   // Closing with the red button can destroy the WebView before pagehide.
   // Give the trusted player a chance to tell Sidecar to dock immediately.
   if isStudio(player.url) {
    player.evaluateJavaScript("window.dispatchEvent(new Event('pagehide'))") { [player] _, _ in
     player.stopLoading()
    }
   }
  }
 }

 func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
  let trusted = isWorkspace(webView, frame) && origin.protocol == "http" && origin.host == "127.0.0.1" && origin.port == studioPort
  decisionHandler(trusted ? .prompt : .deny)
 }

 func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
  guard isWorkspace(webView, frame), let parent = webView.window else { return completionHandler(nil) }
  let panel = NSOpenPanel()
  panel.allowsMultipleSelection = parameters.allowsMultipleSelection
  panel.canChooseDirectories = parameters.allowsDirectories
  panel.canChooseFiles = !parameters.allowsDirectories
  panel.beginSheetModal(for: parent) { completionHandler($0 == .OK ? panel.urls : nil) }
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
  menu("Stream Code", [it("Hide Stream Code", #selector(NSApplication.hide(_:)), "h"), .separator(), it("Quit Stream Code", #selector(NSApplication.terminate(_:)), "q")])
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
