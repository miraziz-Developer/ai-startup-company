// MirAI — native macOS app for the MirAI AI IT company (Paperclip instance "mirai", port 3200).
// Splash screen -> main window with a big start/rest switch and the dashboard,
// the animated office and the CEO chat embedded (no browser needed).
// Quitting the app (or closing its window) lets the agents rest.
import SwiftUI
import WebKit
import AppKit

let home = FileManager.default.homeDirectoryForCurrentUser.path
let studio = home + "/.paperclip-studio"
let base = "http://127.0.0.1:3200"

// MARK: - Office control (wraps the `ofis` script)

@MainActor
final class Office: ObservableObject {
    enum Phase { case off, starting, on, stopping }
    @Published var phase: Phase = .off
    @Published var limit: (text: String, color: Color) = ("", .secondary)
    @Published var reloadToken = 0
    private var timer: Timer?

    init() {
        refresh()
        timer = Timer.scheduledTimer(withTimeInterval: 5, repeats: true) { [weak self] _ in
            Task { @MainActor in self?.refresh() }
        }
    }

    func refresh() {
        Task {
            let up = await Office.serverUp()
            switch (phase, up) {
            case (.starting, false), (.stopping, true): break  // still in transition
            case (_, true):
                if phase != .on { reloadToken += 1 }
                phase = .on
            case (_, false): phase = .off
            }
            limit = Office.readLimit()
        }
    }

    static func serverUp() async -> Bool {
        var req = URLRequest(url: URL(string: base + "/api/health")!)
        req.timeoutInterval = 3
        guard let (_, resp) = try? await URLSession.shared.data(for: req) else { return false }
        return (resp as? HTTPURLResponse)?.statusCode == 200
    }

    static func readLimit() -> (String, Color) {
        guard let data = FileManager.default.contents(atPath: studio + "/mirai/usage-guard-state.json"),
              let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let level = json["level"] as? String else { return ("", .secondary) }
        switch level {
        case "tezlashtir": return ("Limit: ko'p qoldi", .green)
        case "meyorida": return ("Limit: me'yorida", .green)
        case "sekinlashtir": return ("Limit: tejash rejimi", .yellow)
        case "oxirgi": return ("Limit: oxirgi 10%", .orange)
        case "tugadi": return ("Limit tugagan, kutmoqda", .red)
        case "navbat": return ("Navbat: Startup Studio oynasi", .blue)
        default: return ("", .secondary)
        }
    }

    @discardableResult
    static func runOfis(_ arg: String) -> Process {
        let p = Process()
        p.executableURL = URL(fileURLWithPath: "/bin/sh")
        p.arguments = [studio + "/ofis", arg]
        var env = ProcessInfo.processInfo.environment
        env["OFIS_NO_OPEN"] = "1"
        env["OFIS_INSTANCE"] = "mirai"  // the app shows the office itself; don't open a browser tab
        p.environment = env
        try? FileManager.default.createDirectory(atPath: studio + "/logs", withIntermediateDirectories: true)
        let logPath = studio + "/logs/app.log"
        if !FileManager.default.fileExists(atPath: logPath) { FileManager.default.createFile(atPath: logPath, contents: nil) }
        if let log = FileHandle(forWritingAtPath: logPath) {
            log.seekToEndOfFile()
            p.standardOutput = log
            p.standardError = log
        }
        do { try p.run() } catch { NSLog("ofis \(arg) failed: \(error)") }
        return p
    }

    func start() {
        phase = .starting
        Office.runOfis("start").terminationHandler = { _ in
            Task { @MainActor in self.phase = .off; self.refresh() }  // refresh sets .on once the server answers
        }
    }

    func stop() {
        phase = .stopping
        Office.runOfis("stop").terminationHandler = { _ in
            Task { @MainActor in self.phase = .off; self.refresh() }
        }
    }
}

// MARK: - Brand

let brandGradient = LinearGradient(colors: [Color(red: 0.05, green: 0.45, blue: 0.95), Color(red: 0.10, green: 0.70, blue: 0.90),
                                            Color(red: 0.20, green: 0.90, blue: 0.70)],
                                   startPoint: .topLeading, endPoint: .bottomTrailing)

struct LogoMark: View {
    var size: CGFloat
    var body: some View {
        ZStack {
            RoundedRectangle(cornerRadius: size * 0.26, style: .continuous).fill(brandGradient)
            RoundedRectangle(cornerRadius: size * 0.26, style: .continuous)
                .stroke(.white.opacity(0.25), lineWidth: max(1, size * 0.02))
            Image(systemName: "cpu.fill")
                .font(.system(size: size * 0.42, weight: .semibold))
                .foregroundStyle(.white)
                .offset(y: size * 0.04)
            Image(systemName: "sparkles")
                .font(.system(size: size * 0.22, weight: .bold))
                .foregroundStyle(.white.opacity(0.95))
                .offset(x: size * 0.26, y: -size * 0.27)
        }
        .frame(width: size, height: size)
        .shadow(color: Color(red: 0.1, green: 0.7, blue: 0.9).opacity(0.45), radius: size * 0.18)
    }
}

// MARK: - Splash

struct SplashView: View {
    @Binding var entered: Bool
    @State private var glow = false
    var body: some View {
        ZStack {
            LinearGradient(colors: [Color(red: 0.04, green: 0.04, blue: 0.10), Color(red: 0.10, green: 0.06, blue: 0.22)],
                           startPoint: .top, endPoint: .bottom).ignoresSafeArea()
            Circle().fill(brandGradient).frame(width: 520).blur(radius: 140).opacity(glow ? 0.45 : 0.25)
            VStack(spacing: 26) {
                LogoMark(size: 168).scaleEffect(glow ? 1.03 : 0.98)
                Text("MirAI")
                    .font(.system(size: 76, weight: .heavy, design: .rounded))
                    .foregroundStyle(brandGradient)
                Text("AI IT Company · Miraziz Erkinaliyev")
                    .font(.title3).foregroundStyle(.white.opacity(0.7))
                Button { withAnimation(.easeInOut(duration: 0.4)) { entered = true } } label: {
                    HStack(spacing: 10) { Text("Kirish"); Image(systemName: "arrow.right") }
                        .font(.system(size: 22, weight: .bold, design: .rounded))
                        .foregroundStyle(.white)
                        .padding(.horizontal, 56).padding(.vertical, 16)
                        .background(Capsule().fill(brandGradient))
                        .shadow(color: .cyan.opacity(0.6), radius: 18)
                }
                .buttonStyle(.plain)
                .keyboardShortcut(.defaultAction)
                .padding(.top, 10)
                Text("Enter").font(.caption).foregroundStyle(.white.opacity(0.4))
            }
        }
        .onAppear { withAnimation(.easeInOut(duration: 2.2).repeatForever()) { glow = true } }
    }
}

// MARK: - Embedded pages

enum Tab: String, CaseIterable, Identifiable {
    case dashboard = "Dashboard", office = "AI Ofis", chat = "CEO chat", tasks = "Vazifalar"
    var id: String { rawValue }
    var icon: String {
        switch self {
        case .dashboard: return "chart.bar.xaxis"
        case .office: return "person.3.sequence.fill"
        case .chat: return "bubble.left.and.bubble.right.fill"
        case .tasks: return "checklist"
        }
    }
    var url: URL {
        switch self {
        case .dashboard: return URL(string: base + "/MIR/dashboard")!
        case .office: return URL(string: base + "/office.html?c=MIR")!
        case .chat: return URL(string: base + "/MIR/chats/ceo")!
        case .tasks: return URL(string: base + "/MIR/issues")!
        }
    }
}

@MainActor
final class WebStore: NSObject, WKNavigationDelegate {
    static let shared = WebStore()
    private var views: [Tab: WKWebView] = [:]
    func view(for tab: Tab) -> WKWebView {
        if let v = views[tab] { return v }
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()  // keep the dashboard session between launches
        let v = WKWebView(frame: .zero, configuration: config)
        v.setValue(false, forKey: "drawsBackground")
        v.navigationDelegate = self
        v.load(URLRequest(url: tab.url))
        views[tab] = v
        return v
    }
    func reloadAll() { views.forEach { $0.value.load(URLRequest(url: $0.key.url)) } }

    /// A page opened while the server was still warming up can stay blank: reload it when shown.
    func ensureLoaded(_ tab: Tab) {
        guard let v = views[tab], !v.isLoading, (v.title ?? "").isEmpty else { return }
        v.load(URLRequest(url: tab.url))
    }

    // Retry failed loads (server restarting, first compile still running).
    nonisolated func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { retry(webView) }
    nonisolated func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { retry(webView) }
    nonisolated private func retry(_ webView: WKWebView) {
        Task { @MainActor in
            try? await Task.sleep(for: .seconds(3))
            if let tab = self.views.first(where: { $0.value === webView })?.key { webView.load(URLRequest(url: tab.url)) }
        }
    }
}

struct WebPane: NSViewRepresentable {
    let tab: Tab
    func makeNSView(context: Context) -> WKWebView { WebStore.shared.view(for: tab) }
    func updateNSView(_ nsView: WKWebView, context: Context) {}
}

// MARK: - Main window

struct MainView: View {
    @StateObject private var office = Office()
    @State private var tab: Tab = .dashboard

    var body: some View {
        VStack(spacing: 0) {
            topBar
            Divider().opacity(0.4)
            ZStack {
                if office.phase == .on {
                    ForEach(Tab.allCases) { t in
                        WebPane(tab: t).opacity(t == tab ? 1 : 0).allowsHitTesting(t == tab)
                    }
                } else {
                    restingView
                }
            }
        }
        .background(Color(red: 0.06, green: 0.06, blue: 0.09))
        .onChange(of: office.reloadToken) { WebStore.shared.reloadAll() }
    }

    private var topBar: some View {
        HStack(spacing: 18) {
            LogoMark(size: 40)
            VStack(alignment: .leading, spacing: 1) {
                Text("MirAI").font(.system(size: 17, weight: .bold, design: .rounded))
                Text("AI IT Company").font(.caption).foregroundStyle(.secondary)
            }
            Spacer(minLength: 12)
            HStack(spacing: 4) {
                ForEach(Tab.allCases) { t in
                    Button { tab = t; WebStore.shared.ensureLoaded(t) } label: {
                        Label(t.rawValue, systemImage: t.icon)
                            .font(.system(size: 13, weight: .semibold))
                            .padding(.horizontal, 12).padding(.vertical, 7)
                            .background(RoundedRectangle(cornerRadius: 8).fill(t == tab ? Color.white.opacity(0.12) : .clear))
                            .foregroundStyle(t == tab ? .white : .secondary)
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(4)
            .background(RoundedRectangle(cornerRadius: 11).fill(Color.white.opacity(0.05)))
            Spacer(minLength: 12)
            statusPill
            mainSwitch
        }
        .padding(.horizontal, 20).padding(.vertical, 12)
        .background(.ultraThinMaterial)
    }

    private var statusPill: some View {
        let (text, color): (String, Color) = {
            switch office.phase {
            case .on: return ("Ishlayapti", .green)
            case .starting: return ("Ishga tushmoqda…", .yellow)
            case .stopping: return ("To'xtamoqda…", .orange)
            case .off: return ("Dam olmoqda", .gray)
            }
        }()
        return VStack(alignment: .trailing, spacing: 2) {
            HStack(spacing: 6) {
                Circle().fill(color).frame(width: 9, height: 9).shadow(color: color, radius: 4)
                Text(text).font(.system(size: 13, weight: .semibold))
            }
            if office.phase == .on, !office.limit.text.isEmpty {
                Text(office.limit.text).font(.caption2).foregroundStyle(office.limit.color)
            }
        }
    }

    private var mainSwitch: some View {
        let on = office.phase == .on
        let busy = office.phase == .starting || office.phase == .stopping
        return Button { on ? office.stop() : office.start() } label: {
            HStack(spacing: 10) {
                if busy { ProgressView().controlSize(.small).tint(.white) }
                else { Image(systemName: on ? "moon.zzz.fill" : "play.fill") }
                Text(on ? "Dam berish" : "Kompaniyani ishga tushirish")
            }
            .font(.system(size: 15, weight: .bold, design: .rounded))
            .foregroundStyle(.white)
            .padding(.horizontal, 22).padding(.vertical, 11)
            .background(Capsule().fill(on ? AnyShapeStyle(Color.orange.gradient) : AnyShapeStyle(Color.green.gradient)))
            .shadow(color: (on ? Color.orange : Color.green).opacity(0.5), radius: 10)
        }
        .buttonStyle(.plain)
        .disabled(busy)
    }

    private var restingView: some View {
        VStack(spacing: 18) {
            Image(systemName: office.phase == .starting ? "bolt.horizontal.circle.fill" : "moon.stars.fill")
                .font(.system(size: 72)).foregroundStyle(brandGradient)
                .symbolEffect(.pulse, isActive: office.phase != .off)
            Text(office.phase == .starting ? "Kompaniya ishga tushmoqda…" : "Kompaniya dam olmoqda")
                .font(.system(size: 30, weight: .bold, design: .rounded))
            Text(office.phase == .starting ? "1–2 daqiqa. Server, limit maslahatchisi va agentlar yoqilmoqda."
                                           : "Yuqoridagi \"Kompaniyani ishga tushirish\" tugmasini bosing.")
                .foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

// MARK: - App

final class AppDelegate: NSObject, NSApplicationDelegate {
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }

    // Quitting lets the agents rest: stop the office before the app exits.
    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        let p = Office.runOfis("stop")
        DispatchQueue.global().async {
            p.waitUntilExit()
            DispatchQueue.main.async { sender.reply(toApplicationShouldTerminate: true) }
        }
        return .terminateLater
    }
}

struct RootView: View {
    @State private var entered = false
    var body: some View {
        Group {
            if entered { MainView().transition(.opacity) } else { SplashView(entered: $entered).transition(.opacity) }
        }
        .frame(minWidth: 1180, minHeight: 760)
        .preferredColorScheme(.dark)
    }
}

@main
struct MirAIApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) var delegate
    var body: some Scene {
        WindowGroup("MirAI") { RootView() }
            .windowStyle(.hiddenTitleBar)
            .defaultSize(width: 1440, height: 900)
    }
}
