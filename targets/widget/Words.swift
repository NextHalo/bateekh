// The pal's words library (assets/words.json, the same file the app uses) and the daily rotation.
// Rotation: each moment of the day has its own list. A line is picked by
//   (seed for this moment + dayNumber * 29) % count
// 29 shares no factor with the list length (48), so a moment shows every line once before any
// line comes back: no repeat for 48 days. The seed is random per install, so friends see
// different lines on the same day. Keep this in step with src/words/rotation.ts.
import Foundation

struct WordLine: Codable, Hashable {
  let id: String
  let t: String
  let kind: String
  let ref: String?
}

struct Moment: Codable {
  let id: String
  let from: Int
  let label: String
  let mood: String
  let lines: [WordLine]
}

struct RainDua: Codable {
  let ar: String
  let tr: String
  let en: String
  let ref: String
}

struct Rain: Codable {
  let dua: RainDua
  let follow: [WordLine]
}

struct WordsLibrary: Codable {
  let version: Int
  let moments: [Moment]
  let rain: Rain

  static let shared: WordsLibrary? = {
    let bundle = Bundle.main
    let url = bundle.url(forResource: "words", withExtension: "json")
      ?? bundle.url(forResource: "words", withExtension: "json", subdirectory: "assets")
    guard let url, let data = try? Data(contentsOf: url) else { return nil }
    return try? JSONDecoder().decode(WordsLibrary.self, from: data)
  }()
}

enum Rotation {
  static let step = 29

  /// Days since 1 Jan 1970 for the person's local calendar date.
  static func dayNumber(_ date: Date, calendar: Calendar = .current) -> Int {
    let c = calendar.dateComponents([.year, .month, .day], from: date)
    var utc = Calendar(identifier: .gregorian)
    utc.timeZone = TimeZone(identifier: "UTC")!
    let d = utc.date(from: DateComponents(year: c.year, month: c.month, day: c.day)) ?? date
    return Int(floor(d.timeIntervalSince1970 / 86400))
  }

  static func positive(_ x: Int, _ n: Int) -> Int { ((x % n) + n) % n }

  static func momentIndex(hour: Int, moments: [Moment]) -> Int {
    // The night moment runs past midnight until the morning one starts.
    var idx = moments.count - 1
    for (i, m) in moments.enumerated() where hour >= m.from { idx = i }
    if let first = moments.first, hour < first.from { idx = moments.count - 1 }
    return idx
  }

  static func line(for moment: Int, in m: Moment, day: Int, seed: Int) -> WordLine {
    let n = max(1, m.lines.count)
    let s = positive(seed * (moment + 1) * 7, n)
    return m.lines[positive(s + day * step, n)]
  }

  static func rainLine(_ rain: Rain, day: Int, hour: Int, seed: Int) -> WordLine? {
    guard !rain.follow.isEmpty else { return nil }
    return rain.follow[positive(seed + day * 3 + hour, rain.follow.count)]
  }
}

/// What the app shares with the widget (App Group "group.com.getbateekh.app").
enum Shared {
  static let group = "group.com.getbateekh.app"
  static var defaults: UserDefaults? { UserDefaults(suiteName: group) }

  static func int(_ key: String) -> Int? {
    guard let v = defaults?.object(forKey: key) else { return nil }
    if let i = v as? Int { return i }
    if let d = v as? Double { return Int(d) }
    if let s = v as? String { return Int(s) }
    return nil
  }

  static func double(_ key: String) -> Double? {
    guard let v = defaults?.object(forKey: key) else { return nil }
    if let d = v as? Double { return d }
    if let i = v as? Int { return Double(i) }
    if let s = v as? String { return Double(s) }
    return nil
  }

  static var seed: Int { int("words.seed") ?? 0 }
  static var rainOn: Bool { (int("rain.on") ?? 0) == 1 }
  static var rainSpot: (lat: Double, lon: Double)? {
    guard let lat = double("rain.lat"), let lon = double("rain.lon") else { return nil }
    return (lat, lon)
  }
}
