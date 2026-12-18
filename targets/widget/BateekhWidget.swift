// bateekh widget: the pal shares a kind line at five moments of the day, and the Prophet's ﷺ
// dua for rain when it's raining where the person is (only if they turned on rain reminders,
// which saves their approximate location in the App Group). Weather: Apple WeatherKit.
import CoreLocation
import SwiftUI
import WeatherKit
import WidgetKit

struct WordsEntry: TimelineEntry {
  let date: Date
  let label: String
  let mood: String
  let line: WordLine?
  let tint: Color
  let ink: Color
  let dark: Bool
  /// Set when it's raining: show the dua.
  let rain: RainDua?
  let rainFollow: WordLine?
}

struct Palette {
  static func of(_ moment: String) -> (Color, Color, Bool) {
    switch moment {
    case "morning": return (Color(red: 1.0, green: 0.945, blue: 0.839), Color(red: 0.11, green: 0.11, blue: 0.11), false)
    case "midday": return (Color(red: 1.0, green: 0.965, blue: 0.918), Color(red: 0.11, green: 0.11, blue: 0.11), false)
    case "afternoon": return (Color(red: 0.918, green: 0.941, blue: 0.969), Color(red: 0.11, green: 0.11, blue: 0.11), false)
    case "evening": return (Color(red: 0.969, green: 0.902, blue: 0.863), Color(red: 0.11, green: 0.11, blue: 0.11), false)
    default: return (Color(red: 0.137, green: 0.157, blue: 0.184), Color(red: 1.0, green: 0.965, blue: 0.918), true)
    }
  }
  static let rain = Color(red: 0.863, green: 0.906, blue: 0.941)
  static let rainInk = Color(red: 0.11, green: 0.11, blue: 0.11)
}

struct Provider: TimelineProvider {
  func placeholder(in context: Context) -> WordsEntry {
    entry(at: Date(), rain: false)
  }

  func getSnapshot(in context: Context, completion: @escaping (WordsEntry) -> Void) {
    completion(entry(at: Date(), rain: false))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<WordsEntry>) -> Void) {
    let now = Date()
    Task {
      let raining = await isRaining()
      var entries: [WordsEntry] = [entry(at: now, rain: raining)]
      // The next moments over the coming day, each with its own line.
      for start in momentStarts(after: now, hours: 26) {
        entries.append(entry(at: start, rain: false))
      }
      // With rain reminders on, look at the sky again in 30 minutes; otherwise at the next moment.
      let next: Date = Shared.rainOn
        ? now.addingTimeInterval(raining ? 20 * 60 : 30 * 60)
        : (momentStarts(after: now, hours: 26).first ?? now.addingTimeInterval(3600))
      completion(Timeline(entries: entries, policy: .after(next)))
    }
  }

  private func momentStarts(after date: Date, hours: Int) -> [Date] {
    guard let lib = WordsLibrary.shared else { return [] }
    let cal = Calendar.current
    var out: [Date] = []
    let startOfDay = cal.startOfDay(for: date)
    for dayOffset in 0...1 {
      guard let day = cal.date(byAdding: .day, value: dayOffset, to: startOfDay) else { continue }
      for m in lib.moments {
        if let t = cal.date(bySettingHour: m.from, minute: 0, second: 0, of: day), t > date, t < date.addingTimeInterval(Double(hours) * 3600) {
          out.append(t)
        }
      }
    }
    return out.sorted()
  }

  func entry(at date: Date, rain: Bool) -> WordsEntry {
    let hour = Calendar.current.component(.hour, from: date)
    guard let lib = WordsLibrary.shared, !lib.moments.isEmpty else {
      return WordsEntry(date: date, label: "BATEEKH", mood: "happy", line: nil, tint: Palette.of("midday").0, ink: Palette.of("midday").1, dark: false, rain: nil, rainFollow: nil)
    }
    let day = Rotation.dayNumber(date)
    let seed = Shared.seed
    if rain {
      return WordsEntry(date: date, label: "IT’S RAINING", mood: "excited", line: nil, tint: Palette.rain, ink: Palette.rainInk, dark: false,
                        rain: lib.rain.dua, rainFollow: Rotation.rainLine(lib.rain, day: day, hour: hour, seed: seed))
    }
    // Lines before the morning moment belong to the night that started yesterday.
    let mi = Rotation.momentIndex(hour: hour, moments: lib.moments)
    let m = lib.moments[mi]
    let lineDay = hour < (lib.moments.first?.from ?? 0) ? day - 1 : day
    let (tint, ink, dark) = Palette.of(m.id)
    return WordsEntry(date: date, label: m.label, mood: m.mood, line: Rotation.line(for: mi, in: m, day: lineDay, seed: seed),
                      tint: tint, ink: ink, dark: dark, rain: nil, rainFollow: nil)
  }

  /// True when Apple Weather reports rain at the saved approximate location right now.
  private func isRaining() async -> Bool {
    guard Shared.rainOn, let spot = Shared.rainSpot else { return false }
    do {
      let current = try await WeatherService.shared.weather(for: CLLocation(latitude: spot.lat, longitude: spot.lon), including: .current)
      switch current.condition {
      case .drizzle, .rain, .heavyRain, .sunShowers, .freezingDrizzle, .freezingRain,
           .isolatedThunderstorms, .scatteredThunderstorms, .thunderstorms, .strongStorms:
        return true
      default:
        return false
      }
    } catch {
      return false
    }
  }
}

func palImage(_ mood: String) -> String {
  switch mood {
  case "excited": return "palExcited"
  case "thinking": return "palThinking"
  case "sleepy": return "palSleepy"
  default: return "palHappy"
  }
}

func link(_ e: WordsEntry) -> URL? {
  if e.rain != nil { return URL(string: "bateekh://words?rain=1") }
  guard let id = e.line?.id else { return URL(string: "bateekh://words") }
  return URL(string: "bateekh://words?id=\(id)")
}

struct WordsView: View {
  @Environment(\.widgetFamily) var family
  let entry: WordsEntry

  var body: some View {
    Group {
      switch family {
      case .accessoryInline: inline
      case .accessoryRectangular: rectangular
      case .systemMedium: medium
      default: small
      }
    }
    .widgetURL(link(entry))
    // iOS 17 needs a container background on every widget; the lock screen ones stay clear.
    .containerBackground(for: .widget) {
      if family == .accessoryInline || family == .accessoryRectangular { Color.clear } else { entry.tint }
    }
  }

  private var refText: String? { entry.rain?.ref ?? entry.line?.ref }
  private var mainText: String { entry.rain?.en ?? entry.line?.t ?? "Open bateekh to meet your pal." }

  // Lock screen, above the clock: one short line.
  private var inline: some View {
    Text(entry.rain != nil ? "Raining · say the rain dua" : mainText)
  }

  // Lock screen, under the clock.
  private var rectangular: some View {
    VStack(alignment: .leading, spacing: 1) {
      if let r = entry.rain {
        Text(r.ar).font(.system(size: 15, weight: .bold)).lineLimit(1).minimumScaleFactor(0.7)
          .frame(maxWidth: .infinity, alignment: .trailing)
        Text(r.en).font(.system(size: 12, weight: .semibold, design: .rounded)).lineLimit(2)
      } else {
        Text(mainText).font(.system(size: 13, weight: .semibold, design: .rounded)).lineLimit(3).minimumScaleFactor(0.8)
        if let ref = refText { Text(ref).font(.system(size: 10, weight: .bold)).opacity(0.8) }
      }
    }
  }

  private var small: some View {
    VStack(alignment: .leading, spacing: 4) {
      HStack(spacing: 4) {
        Image(palImage(entry.mood)).resizable().scaledToFit().frame(width: 46, height: 46)
        Text(entry.label).font(.system(size: 10, weight: .heavy)).foregroundStyle(entry.ink.opacity(0.7)).lineLimit(2)
      }
      if let r = entry.rain {
        Text(r.ar).font(.system(size: 18, weight: .bold)).foregroundStyle(entry.ink)
          .frame(maxWidth: .infinity, alignment: .trailing).lineLimit(1).minimumScaleFactor(0.6)
        Text(r.en).font(.system(size: 12, weight: .semibold, design: .rounded)).foregroundStyle(entry.ink).lineLimit(2)
      } else {
        Text(mainText).font(.system(size: 14, weight: .semibold, design: .rounded)).foregroundStyle(entry.ink)
          .lineLimit(5).minimumScaleFactor(0.75)
      }
      Spacer(minLength: 0)
      if let ref = refText {
        Text(ref.uppercased()).font(.system(size: 9, weight: .heavy)).foregroundStyle(entry.ink.opacity(0.7)).lineLimit(1)
      }
    }
  }

  private var medium: some View {
    HStack(spacing: 10) {
      Image(palImage(entry.mood)).resizable().scaledToFit().frame(width: 92, height: 92)
      VStack(alignment: .leading, spacing: 4) {
        Text(entry.label).font(.system(size: 11, weight: .heavy)).foregroundStyle(entry.ink.opacity(0.7))
        if let r = entry.rain {
          Text(r.ar).font(.system(size: 22, weight: .bold)).foregroundStyle(entry.ink)
            .frame(maxWidth: .infinity, alignment: .trailing).lineLimit(1).minimumScaleFactor(0.6)
          Text(r.tr).font(.system(size: 12, weight: .heavy, design: .rounded)).foregroundStyle(entry.ink)
          Text(r.en).font(.system(size: 12, weight: .semibold, design: .rounded)).foregroundStyle(entry.ink.opacity(0.85))
          if let f = entry.rainFollow {
            Text(f.t).font(.system(size: 12, weight: .semibold, design: .rounded)).foregroundStyle(entry.ink.opacity(0.85)).lineLimit(2)
          }
        } else {
          Text(mainText).font(.system(size: 16, weight: .semibold, design: .rounded)).foregroundStyle(entry.ink)
            .lineLimit(4).minimumScaleFactor(0.8)
        }
        Spacer(minLength: 0)
        HStack {
          if let ref = refText { Text(ref.uppercased()).font(.system(size: 9, weight: .heavy)).foregroundStyle(entry.ink.opacity(0.7)) }
          Spacer()
          // Apple asks apps that show WeatherKit data to show the Apple Weather mark.
          if entry.rain != nil { Text("\u{F8FF} Weather").font(.system(size: 9, weight: .semibold)).foregroundStyle(entry.ink.opacity(0.6)) }
        }
      }
    }
  }
}

struct WordsWidget: Widget {
  let kind = "WordsWidget"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: Provider()) { entry in
      WordsView(entry: entry)
    }
    .configurationDisplayName("bateekh pal")
    .description("Kind words from your pal through the day, and the rain dua when it rains.")
    .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryInline])
  }
}

@main
struct BateekhWidgets: WidgetBundle {
  var body: some Widget {
    WordsWidget()
  }
}
