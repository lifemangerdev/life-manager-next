import AppKit
import CoreGraphics

private let idleLimit: TimeInterval = 5 * 60
private let anyInputEvent = CGEventType(rawValue: UInt32.max)! // kCGAnyInputEventType

final class UsageTracker: NSObject, NSApplicationDelegate, NSMenuDelegate {
    private let workspace = NSWorkspace.shared
    private let statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
    private let menu = NSMenu()
    private let historyURL: URL
    private var history = UsageHistory()
    private var timer: Timer?
    private var app: TrackedApp?
    private var lastTick = ProcessInfo.processInfo.systemUptime
    private var wasIdle = false
    private var samplesUntilSave = 30
    private var dirty = false
    private var historyUnreadable = false
    private var saveFailed = false
    private var sessionActive = true
    private var screenAwake = true
    private var systemAwake = true
    private var paused = false
    private lazy var lifeManagerSync = LifeManagerSync { [weak self] in
        guard let self else { return [:] }
        self.sample()
        return self.history.syncSnapshot(id: self.deviceID)
    }
    private lazy var deviceID: String = {
        let defaults = UserDefaults.standard
        if let saved = defaults.string(forKey: "usageSyncDeviceID") { return saved }
        let id = UUID().uuidString
        defaults.set(id, forKey: "usageSyncDeviceID")
        return id
    }()

    override init() {
        let support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        historyURL = support.appendingPathComponent("Life Manager App Usage/usage.json")
        super.init()
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        if FileManager.default.fileExists(atPath: historyURL.path) {
            do {
                history = try JSONDecoder().decode(UsageHistory.self, from: Data(contentsOf: historyURL))
            } catch {
                historyUnreadable = true
            }
        }
        paused = UserDefaults.standard.bool(forKey: "trackingPaused")
        statusItem.button?.image = NSImage(systemSymbolName: "chart.bar.xaxis", accessibilityDescription: "Life Manager App Usage")
        statusItem.button?.toolTip = "Life Manager App Usage"
        statusItem.menu = menu
        menu.delegate = self

        let events: [(Notification.Name, Selector)] = [
            (NSWorkspace.didActivateApplicationNotification, #selector(appChanged)),
            (NSWorkspace.sessionDidResignActiveNotification, #selector(sessionStopped)),
            (NSWorkspace.sessionDidBecomeActiveNotification, #selector(sessionStarted)),
            (NSWorkspace.screensDidSleepNotification, #selector(screenStopped)),
            (NSWorkspace.screensDidWakeNotification, #selector(screenStarted)),
            (NSWorkspace.willSleepNotification, #selector(systemStopped)),
            (NSWorkspace.didWakeNotification, #selector(systemStarted))
        ]
        for (event, action) in events {
            workspace.notificationCenter.addObserver(self, selector: action, name: event, object: nil)
        }
        screenAwake = CGDisplayIsAsleep(CGMainDisplayID()) == 0
        updateApp(workspace.frontmostApplication)
        let timer = Timer(timeInterval: 1, target: self, selector: #selector(tick), userInfo: nil, repeats: true)
        RunLoop.main.add(timer, forMode: .common)
        self.timer = timer
        menuNeedsUpdate(menu)
        lifeManagerSync.resume()
    }

    private var canTrack: Bool { !paused && sessionActive && screenAwake && systemAwake }

    private func updateApp(_ running: NSRunningApplication?) {
        guard let running, running.activationPolicy == .regular, running.processIdentifier != ProcessInfo.processInfo.processIdentifier,
              let name = running.localizedName, !name.isEmpty else {
            app = nil
            return
        }
        app = TrackedApp(id: running.bundleIdentifier ?? running.bundleURL?.path ?? name, name: name)
    }

    private func sample() {
        let now = ProcessInfo.processInfo.systemUptime
        let elapsed = now - lastTick
        lastTick = now

        let idle = CGEventSource.secondsSinceLastEventType(.combinedSessionState, eventType: anyInputEvent)
        let previouslyIdle = wasIdle
        wasIdle = idle >= idleLimit
        // Skip discontinuities after sleep or a stalled process. Count only the active part of an idle transition.
        guard canTrack, let app, elapsed > 0, elapsed < 5 else { return }
        let skippedAtStart = previouslyIdle ? max(0, elapsed - idle) : 0
        let skippedAtEnd = min(elapsed, max(0, idle - idleLimit))
        let end = Date().addingTimeInterval(-skippedAtEnd)
        let seconds = elapsed - skippedAtStart - skippedAtEnd
        guard seconds > 0 else { return }
        history.record(app, from: end.addingTimeInterval(-seconds), to: end)
        dirty = true
    }

    @objc private func tick() {
        sample()
        updateApp(workspace.frontmostApplication)
        samplesUntilSave -= 1
        if samplesUntilSave <= 0 {
            save()
            lifeManagerSync.refresh()
        }
    }

    @objc private func appChanged(_ notification: Notification) {
        sample()
        let running = notification.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication
        updateApp(running ?? workspace.frontmostApplication)
    }

    @objc private func sessionStopped() { sample(); sessionActive = false; save() }
    @objc private func sessionStarted() { sample(); sessionActive = true; updateApp(workspace.frontmostApplication) }
    @objc private func screenStopped() { sample(); screenAwake = false; save() }
    @objc private func screenStarted() { sample(); screenAwake = true; updateApp(workspace.frontmostApplication) }
    @objc private func systemStopped() { sample(); systemAwake = false; save() }
    @objc private func systemStarted() { sample(); systemAwake = true; updateApp(workspace.frontmostApplication) }

    private func save() {
        samplesUntilSave = 30
        guard dirty, !historyUnreadable else { return }
        do {
            try FileManager.default.createDirectory(at: historyURL.deletingLastPathComponent(), withIntermediateDirectories: true)
            try JSONEncoder().encode(history).write(to: historyURL, options: .atomic)
            dirty = false
            saveFailed = false
        } catch {
            saveFailed = true
            NSLog("Could not save app usage: %@", error.localizedDescription)
        }
    }

    func menuNeedsUpdate(_ menu: NSMenu) {
        sample()
        menu.removeAllItems()
        let today = Date()
        addDay("Today", date: today, to: menu)
        if let yesterday = Calendar.current.date(byAdding: .day, value: -1, to: today) {
            addDay("Yesterday", date: yesterday, to: menu)
        }
        menu.addItem(.separator())
        if historyUnreadable {
            menu.addItem(NSMenuItem(title: "Could not read saved app usage", action: nil, keyEquivalent: ""))
        } else if saveFailed {
            menu.addItem(NSMenuItem(title: "Could not save app usage", action: nil, keyEquivalent: ""))
        }
        let show = NSMenuItem(title: "Open Life Manager", action: #selector(openLifeManager), keyEquivalent: "")
        show.target = self
        menu.addItem(show)
        let toggle = NSMenuItem(title: paused ? "Resume tracking" : "Pause tracking", action: #selector(togglePause), keyEquivalent: "")
        toggle.target = self
        menu.addItem(toggle)
        let quit = NSMenuItem(title: "Quit App Usage", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        quit.target = NSApp
        menu.addItem(quit)
    }

    private func addDay(_ title: String, date: Date, to menu: NSMenu) {
        let totals = history.totals(on: date)
        let published = NSMenu(title: title)
        published.autoenablesItems = false
        if totals.isEmpty {
            published.addItem(withTitle: "No app usage recorded", action: nil, keyEquivalent: "")
        }
        for total in totals {
            let seconds = Int(total.seconds.rounded(.down))
            let duration = seconds >= 3600 ? "\(seconds / 3600)h \(seconds / 60 % 60)m" :
                seconds >= 60 ? "\(seconds / 60)m \(seconds % 60)s" : seconds > 0 ? "\(seconds)s" : "<1s"
            let item = NSMenuItem(title: "\(total.name)   \(duration)", action: nil, keyEquivalent: "")
            item.isEnabled = true
            published.addItem(item)
        }
        let item = NSMenuItem(title: title, action: nil, keyEquivalent: "")
        item.submenu = published
        menu.addItem(item)
    }

    @objc private func openLifeManager() { lifeManagerSync.show() }

    @objc private func togglePause() {
        sample()
        paused.toggle()
        UserDefaults.standard.set(paused, forKey: "trackingPaused")
        updateApp(workspace.frontmostApplication)
        save()
    }

    func applicationWillTerminate(_ notification: Notification) {
        sample()
        save()
        timer?.invalidate()
        workspace.notificationCenter.removeObserver(self)
    }
}

let app = NSApplication.shared
let tracker = UsageTracker()
app.delegate = tracker
app.run()
