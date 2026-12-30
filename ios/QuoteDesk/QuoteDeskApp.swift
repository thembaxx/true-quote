import SwiftUI
import UserNotifications

private final class Alerts: NSObject, UNUserNotificationCenterDelegate {
  nonisolated func userNotificationCenter(
    _ center: UNUserNotificationCenter, willPresent notification: UNNotification
  ) async -> UNNotificationPresentationOptions {
    [.banner, .list]
  }
  nonisolated func userNotificationCenter(
    _ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse
  ) async {
    let id = response.notification.request.identifier
    await MainActor.run {
      UserDefaults.standard.set(id, forKey: "openRequest")
      NotificationCenter.default.post(name: .openRequest, object: nil)
    }
  }
}
extension Notification.Name { static let openRequest = Notification.Name("QuoteDesk.openRequest") }

@main struct QuoteDeskApp: App {
  private let alerts = Alerts()
  init() { UNUserNotificationCenter.current().delegate = alerts }
  var body: some Scene {
    WindowGroup {
      #if QD_VISUAL_REVIEW && targetEnvironment(simulator)
      Workspace().reviewWidth()
      #else
      Workspace()
      #endif
    }
  }
}

extension EnvironmentValues {
  var deskReduceMotion: Bool {
    #if QD_VISUAL_REVIEW && targetEnvironment(simulator)
    if ProcessInfo.processInfo.environment["QD_REDUCE_MOTION"] == "1" { return true }
    #endif
    return accessibilityReduceMotion
  }
}

extension Color {
  static func pair(_ light: Int, _ dark: Int) -> Color {
    Color(
      uiColor: UIColor { traits in
        let n = traits.userInterfaceStyle == .dark ? dark : light
        return UIColor(
          red: CGFloat(n >> 16) / 255, green: CGFloat((n >> 8) & 255) / 255,
          blue: CGFloat(n & 255) / 255, alpha: 1)
      })
  }
  static let canvas = pair(0xF7F8FA, 0x0D0F12)
  static let paper = pair(0xFFFFFF, 0x161920)
  static let mist = pair(0xEEF0F4, 0x1F242E)
  static let ink = pair(0x111318, 0xF2F4F8)
  static let muted = pair(0x414959, 0xB5BECD)
  static let action = pair(0x10448A, 0x92BAFF)
  static let caution = pair(0x763D00, 0xF5B041)
  static let good = pair(0x095128, 0x76D5A6)
  static let blocked = pair(0x872019, 0xFF9C96)
}

struct Primary: ButtonStyle {
  @Environment(\.isEnabled) var enabled
  func makeBody(configuration: Configuration) -> some View {
    configuration.label.font(.body.weight(.semibold)).padding(.horizontal, 16)
      .frame(maxWidth: .infinity, minHeight: 48)
      .foregroundStyle(enabled ? Color.paper : .muted)
      .background(enabled ? Color.action : .mist, in: RoundedRectangle(cornerRadius: 12))
      .opacity(configuration.isPressed ? 0.8 : 1)
  }
}

struct Workspace: View {
  @AppStorage("appearance") private var appearance = "System"
  @State private var desk = Desk()
  @Environment(\.horizontalSizeClass) var size
  @Environment(\.scenePhase) var phase
  @Environment(\.deskReduceMotion) var reduce
  @State private var columns = NavigationSplitViewVisibility.all
  private var navigation: some View {
    Group {
      if size == .regular {
        NavigationSplitView(columnVisibility: $columns) {
          main.navigationSplitViewColumnWidth(min: 340, ideal: 430, max: 650)
        } detail: {
          NavigationStack { Inspector(item: desk.detail ?? .shelf) }
        }.navigationSplitViewStyle(.balanced)
      } else {
        NavigationStack {
          Home().navigationDestination(
            isPresented: Binding(
              get: { desk.current != nil }, set: { if !$0 { desk.current = nil } })
          ) {
            Conversation()
          }
        }
      }
    }
    .overlay {
      if phase != .active {
        Color.canvas.ignoresSafeArea().overlay { Mark() }
      }
    }
  }

  private var presentations: some View {
    @Bindable var store = desk
    return
      navigation
      .fullScreenCover(item: $store.full) { item in
        NavigationStack { Inspector(item: item) }
          #if QD_VISUAL_REVIEW && targetEnvironment(simulator)
          .reviewWidth()
          #endif
          .sheet(item: $store.panel) { panel in panelView(panel) }
          .overlay { if phase != .active { Color.canvas.ignoresSafeArea() } }
      }
      .fullScreenCover(
        isPresented: Binding(
          get: { desk.panel == .voice && !desk.regular },
          set: { if !$0 && desk.panel == .voice { desk.panel = nil } }
        )
      ) { panelView(.voice) }
      .sheet(
        item: Binding<Panel?>(
          get: { desk.full == nil && (desk.regular || desk.panel != .voice) ? desk.panel : nil },
          set: { if desk.full == nil && (desk.regular || desk.panel != .voice) { desk.panel = $0 } }
        )
      ) { panel in
        panelView(panel)
      }
  }

  private var warningPresented: Binding<Bool> {
    Binding(get: { desk.warning != nil }, set: { if !$0 { desk.warning = nil } })
  }

  var body: some View {
    presentations.alert(
      "QuoteDesk",
      isPresented: warningPresented
    ) {
      Button("OK") { desk.warning = nil }
    } message: {
      Text(desk.warning ?? "")
    }
    .preferredColorScheme(appearance == "System" ? nil : appearance == "Dark" ? .dark : .light)
    .environment(desk).tint(Color.action).foregroundStyle(Color.ink)
    .onChange(of: size, initial: true) { _, value in desk.resize(value == .regular) }
    .onChange(of: desk.current) { _, _ in desk.voice.stop() }
    .onChange(of: phase, initial: true) { _, value in
      if value == .background { desk.background() }
      if value == .active {
        desk.restore()
        openRequest()
      }
    }
    #if QD_VISUAL_REVIEW && targetEnvironment(simulator)
    .task(id: phase) {
      guard phase == .active, let screen = ProcessInfo.processInfo.environment["QD_SCREEN"] else {
        return
      }
      let key = ProcessInfo.processInfo.environment["QD_RUN"] ?? screen
      let marker = URL.documentsDirectory.appending(path: key + ".ready")
      guard !FileManager.default.fileExists(atPath: marker.path) else { return }
      do {
        try desk.prepareCapture(screen)
        try await Task.sleep(for: .seconds(2))
        try Data(screen.utf8).write(to: marker, options: .atomic)
      } catch is CancellationError {
        return
      } catch {
        fatalError("Could not prepare \(screen): \(error)")
      }
    }
    #endif
    .onReceive(NotificationCenter.default.publisher(for: .openRequest)) { _ in openRequest() }
    .animation(reduce ? nil : .easeInOut(duration: 0.2), value: desk.regular)
  }
  @ViewBuilder var main: some View {
    if desk.current == nil { Home() } else { Conversation() }
  }
  func panelView(_ panel: Panel) -> some View {
    NavigationStack {
      Group {
        switch panel {
        case .bookmarks: Bookmarks()
        case .decision: if let quote = desk.selected { DecisionView(quote: quote).id(quote.id) }
        case .voice: VoiceSettings()
        case .alerts: NotificationSettings()
        case .settings: DeskSettings()
        }
      }
      .navigationTitle(panel.rawValue).navigationBarTitleDisplayMode(.inline)
      .toolbar {
        ToolbarItem(placement: .cancellationAction) {
          Button("Close") { desk.panel = nil }.disabled(desk.sending)
        }
      }
    }
    .interactiveDismissDisabled(desk.sending)
    .presentationDetents(panel == .bookmarks || panel == .settings ? [.medium, .large] : [.large])
    .presentationDragIndicator(.visible)
    .overlay { if phase != .active { Color.canvas.ignoresSafeArea() } }
  }
  func openRequest() {
    guard phase == .active, let id = UserDefaults.standard.string(forKey: "openRequest") else {
      return
    }
    UserDefaults.standard.removeObject(forKey: "openRequest")
    if let p = desk.archive.proposals.first(where: { $0.id == id }) {
      desk.open(p.quote)
    } else if desk.threads[id] != nil {
      desk.current = id
    } else {
      desk.warning = "This comparison is no longer open. Run it again for current prices."
    }
  }
}

struct Mark: View {
  var size: CGFloat = 36

  var body: some View {
    // Same even-odd paths and 100-unit view box as src/lib/brand-mark.ts.
    Path { path in
      path.move(to: CGPoint(x: 78.7, y: 45.7))
      path.addCurve(
        to: CGPoint(x: 45.7, y: 78.7), control1: CGPoint(x: 78.7, y: 65),
        control2: CGPoint(x: 65, y: 78.7))
      path.addCurve(
        to: CGPoint(x: 12.7, y: 45.7), control1: CGPoint(x: 26.4, y: 78.7),
        control2: CGPoint(x: 12.7, y: 65))
      path.addCurve(
        to: CGPoint(x: 45.7, y: 12.7), control1: CGPoint(x: 12.7, y: 26.4),
        control2: CGPoint(x: 26.4, y: 12.7))
      path.addCurve(
        to: CGPoint(x: 78.7, y: 45.7), control1: CGPoint(x: 65, y: 12.7),
        control2: CGPoint(x: 78.7, y: 26.4))
      path.closeSubpath()
      path.move(to: CGPoint(x: 83.1, y: 62.59))
      path.addCurve(
        to: CGPoint(x: 83.1, y: 83.1), control1: CGPoint(x: 88.76, y: 68.25),
        control2: CGPoint(x: 88.76, y: 77.43))
      path.addCurve(
        to: CGPoint(x: 62.59, y: 83.1), control1: CGPoint(x: 77.43, y: 88.76),
        control2: CGPoint(x: 68.25, y: 88.76))
      path.addLine(to: CGPoint(x: 34.3, y: 54.81))
      path.addCurve(
        to: CGPoint(x: 34.3, y: 34.3), control1: CGPoint(x: 28.64, y: 49.15),
        control2: CGPoint(x: 28.64, y: 39.97))
      path.addCurve(
        to: CGPoint(x: 54.81, y: 34.3), control1: CGPoint(x: 39.97, y: 28.64),
        control2: CGPoint(x: 49.15, y: 28.64))
      path.closeSubpath()
    }
    .applying(CGAffineTransform(scaleX: size / 150, y: size / 150))
    .fill(Color.white, style: FillStyle(eoFill: true))
    .frame(width: size * 2 / 3, height: size * 2 / 3)
    .frame(width: size, height: size)
    .background(
      Color(red: 0.176, green: 0.235, blue: 0.788), in: RoundedRectangle(cornerRadius: size / 4)
    )
    .accessibilityHidden(true)
  }
}
struct Status: View {
  let text: String
  @Environment(\.deskReduceMotion) var reduce
  var body: some View {
    HStack(spacing: 6) {
      Circle().frame(width: 7, height: 7)
      Text(text).font(.subheadline)
    }
    .foregroundStyle(text == "Verified" ? Color.good : text == "Needs check" ? .blocked : .action)
    .contentTransition(.opacity)
    .animation(reduce ? nil : .easeInOut(duration: 0.2), value: text)
  }
}

struct Home: View {
  @Environment(Desk.self) var desk
  func status(_ t: Thread) -> String {
    if desk.running == t.id { return "Checking" }
    if t.latest.contains(where: { desk.proposal($0)?.active == true }) { return "Locked" }
    if t.latest.isEmpty || t.latest.contains(where: { !$0.verified }) { return "Needs check" }
    return "Verified"
  }
  var kept: [Check] {
    desk.archive.checks.filter {
      $0.kept != nil && (desk.category == nil || $0.shape.category == desk.category)
    }
  }
  var visible: [Thread] {
    desk.order.compactMap { desk.threads[$0] }.filter { t in
      !t.turns.isEmpty
        && (desk.category == nil || t.latest.contains { $0.category == desk.category })
    }
  }
  var body: some View {
    VStack(spacing: 0) {
      HStack {
        Mark()
        Menu {
          Picker(
            "Show comparisons",
            selection: Binding(get: { desk.category }, set: { desk.category = $0 })
          ) {
            Text("All categories").tag(nil as Category?)
            ForEach(Category.allCases, id: \.self) { c in
              Label(c.title, systemImage: c.icon).tag(Optional(c))
            }
          }
        } label: {
          HStack(spacing: 8) {
            Text(desk.category?.title ?? "All categories").font(.body.weight(.medium))
            Image(systemName: "chevron.down").font(.caption)
          }.padding(.horizontal, 12).frame(minHeight: 44).background(Color.mist, in: Capsule())
        }.foregroundStyle(Color.ink)
        Spacer()
        Button {
          desk.show(.shelf)
        } label: {
          Image(systemName: "square.stack").frame(width: 44, height: 44)
        }.accessibilityLabel("Compare shelf")
        Button {
          desk.panel = .settings
        } label: {
          Image(systemName: "gearshape").frame(width: 44, height: 44)
        }.accessibilityLabel("Desk settings")
      }.font(.body).foregroundStyle(Color.ink).padding(.horizontal, 16).padding(.vertical, 8)
      if visible.isEmpty && kept.isEmpty
        && !desk.archive.proposals.contains(where: {
          desk.category == nil || $0.quote.category == desk.category
        })
      {
        GeometryReader { bounds in
          ScrollView {
            VStack(spacing: 16) {
              Mark(size: 56)
              VStack(spacing: 8) {
                Text("Compare costs").font(.largeTitle.weight(.semibold)).accessibilityAddTraits(
                  .isHeader)
                Text("and see the catch").font(.title3).foregroundStyle(Color.muted)
              }.multilineTextAlignment(.center)
            }.padding(16).frame(maxWidth: .infinity, minHeight: bounds.size.height)
          }
        }
      } else {
        ScrollView {
          LazyVStack(alignment: .leading, spacing: 12) {
            if !kept.isEmpty {
              Heading("Pinned checks")
              ForEach(kept) { check in
                Button {
                  desk.start(check.shape.prompt)
                } label: {
                  Label(check.shape.title, systemImage: "pin").frame(minHeight: 44)
                }
              }
            }
            ForEach(groupNames, id: \.self) { name in
              let items = visible.filter { t in
                desk.grouped
                  ? (t.latest.first?.category.title ?? "Other") == name : status(t) == name
              }
              if !items.isEmpty {
                Heading(name)
                ForEach(items) { thread in
                  Button {
                    desk.current = thread.id
                  } label: {
                    VStack(alignment: .leading, spacing: 6) {
                      Text(thread.title).font(.headline).multilineTextAlignment(.leading)
                      Status(text: status(thread))
                      if let first = thread.latest.first {
                        Text(first.category.title).font(.subheadline).padding(.horizontal, 10)
                          .padding(.vertical, 4).background(Color.mist, in: Capsule())
                        Spread(rows: thread.latest)
                      }
                    }.frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 6)
                      .contentShape(Rectangle())
                  }.buttonStyle(.plain)
                }
              }
            }
            if !desk.archive.proposals.isEmpty {
              Heading("Decisions")
              ForEach(
                desk.archive.proposals.filter {
                  (desk.category == nil || $0.quote.category == desk.category)
                    && desk.proposal($0.quote)?.id == $0.id
                }
              ) { p in
                Button {
                  desk.open(p.quote)
                } label: {
                  Label(
                    p.quote.name + " · "
                      + (p.reference != nil ? "Confirmed" : p.active ? "Locked" : "Expired"),
                    systemImage: "doc.text"
                  ).frame(minHeight: 44)
                }
              }
            }
          }.padding(16)
        }
      }
    }.background(
      LinearGradient(
        colors: [Color.paper, Color.canvas, Color.mist], startPoint: .top, endPoint: .bottom
      ).ignoresSafeArea()
    ).safeAreaInset(edge: .bottom, spacing: 0) { Composer() }
  }
  var groupNames: [String] {
    desk.grouped
      ? Category.allCases.map(\.title) + ["Other"]
      : ["Checking", "Verified", "Needs check", "Locked"]
  }
}

struct Heading: View {
  let title: String
  init(_ title: String) { self.title = title }
  var body: some View {
    Text(title).font(.subheadline.weight(.semibold)).foregroundStyle(Color.muted).padding(.top, 12)
      .accessibilityAddTraits(.isHeader)
  }
}
struct Spread: View {
  let rows: [Quote]
  var body: some View {
    if let first = rows.first, first.shape.complete,
      rows.allSatisfy({ $0.verified && $0.group == first.group }),
      let low = rows.map(\.monthly).min(), let high = rows.map(\.monthly).max()
    {
        Group {
          if rows.count == 1 {
            Text("\(rand(low)) / month")
          } else if low == high {
            Text("All options cost \(rand(low)) per month")
          } else {
            Text("\(rand(low)) – \(rand(high)) · \(rand(high-low)) monthly spread")
          }
        }.monospacedDigit().foregroundStyle(Color.muted)
    }
  }
}
struct Bookmarks: View {
  @Environment(Desk.self) var desk
  @State private var query = ""
  var body: some View {
    List {
      if !desk.archive.checks.contains(where: { $0.kept != nil }) {
        Text("After you price the same details three times, you can save them here for 90 days.")
        Button("New comparison") {
          desk.panel = nil
          desk.start()
        }
      }
      ForEach(
        desk.archive.checks.filter {
          $0.kept != nil
            && (query.isEmpty || $0.shape.title.localizedCaseInsensitiveContains(query))
        }
      ) { check in
        Button {
          desk.panel = nil
          desk.start(check.shape.prompt)
        } label: {
          Label(check.shape.title, systemImage: check.shape.category.icon).frame(minHeight: 44)
        }
        Button("Remove", role: .destructive) { desk.archive.checks.removeAll { $0.id == check.id } }
      }
    }.searchable(
      text: $query, placement: .navigationBarDrawer(displayMode: .always),
      prompt: "Search saved checks")
  }
}
