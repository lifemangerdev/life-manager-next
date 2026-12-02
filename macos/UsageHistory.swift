import Foundation
import CryptoKit

struct TrackedApp {
    let id: String
    let name: String
}

struct AppTotal: Codable {
    var name: String
    var seconds: TimeInterval
}

struct UsageHistory: Codable {
    private var days: [String: [String: AppTotal]] = [:]

    mutating func record(_ app: TrackedApp, from start: Date, to end: Date, calendar: Calendar = .current) {
        var cursor = start
        while cursor < end, let day = calendar.dateInterval(of: .day, for: cursor) {
            let boundary = min(day.end, end)
            let key = Self.dayKey(cursor, calendar: calendar)
            let previous = days[key]?[app.id]?.seconds ?? 0
            days[key, default: [:]][app.id] = AppTotal(
                name: app.name, seconds: previous + boundary.timeIntervalSince(cursor)
            )
            cursor = boundary
        }
    }

    func totals(on date: Date, calendar: Calendar = .current) -> [AppTotal] {
        (days[Self.dayKey(date, calendar: calendar)] ?? [:]).values.sorted {
            if $0.seconds == $1.seconds { return $0.name.localizedStandardCompare($1.name) == .orderedAscending }
            return $0.seconds > $1.seconds
        }
    }

    func syncSnapshot(id: String, now: Date = Date(), calendar: Calendar = .current) -> [String: Any] {
        var snapshot: [String: [[String: Any]]] = [:]
        for day in [now, calendar.date(byAdding: .day, value: -1, to: now) ?? now] {
            let key = Self.dayKey(day, calendar: calendar)
            let apps = days[key] ?? [:]
            snapshot[key] = apps.keys.sorted().compactMap { id in
                guard let total = apps[id], total.seconds >= 1 else { return nil }
                // For an unbundled app the local fallback can contain a path. Send only a stable fingerprint.
                let fingerprint = SHA256.hash(data: Data(id.utf8)).map { String(format: "%02x", $0) }.joined()
                return ["id": fingerprint, "name": total.name, "seconds": Int(total.seconds)]
            }
        }
        return ["id": id, "days": snapshot]
    }

    private static func dayKey(_ date: Date, calendar: Calendar) -> String {
        var gregorian = Calendar(identifier: .gregorian)
        gregorian.timeZone = calendar.timeZone
        let parts = gregorian.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
    }
}
