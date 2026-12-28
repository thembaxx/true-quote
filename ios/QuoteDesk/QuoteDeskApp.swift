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
  var body: some Scene { WindowGroup { Workspace() } }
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
  @Environment(\.accessibilityReduceMotion) var reduce
  @State private var columns = NavigationSplitViewVisibility.all
  var body: some View {
    @Bindable var store = desk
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
    .fullScreenCover(item: $store.full) { item in
      NavigationStack { Inspector(item: item) }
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
      item: Binding(
        get: { desk.full == nil && (desk.regular || desk.panel != .voice) ? desk.panel : nil },
        set: { if desk.full == nil && (desk.regular || desk.panel != .voice) { desk.panel = $0 } })
    ) { panel in
      panelView(panel)
    }
    .alert(
      "QuoteDesk",
      isPresented: Binding(get: { desk.warning != nil }, set: { if !$0 { desk.warning = nil } })
    ) {
      Button("OK") { desk.warning = nil }
    } message: {
      Text(desk.warning ?? "")
    }
    .preferredColorScheme(appearance == "System" ? nil : appearance == "Dark" ? .dark : .light)
    .environment(desk).tint(.action).foregroundStyle(Color.ink)
    .onChange(of: size, initial: true) { _, value in desk.resize(value == .regular) }
    .onChange(of: desk.current) { _, _ in desk.voice.stop() }
    .onChange(of: phase, initial: true) { _, value in
      if value == .background { desk.background() }
      if value == .active {
        desk.restore()
        openRequest()
      }
    }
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
  var body: some View {
    Image("QuoteDeskMark").resizable().scaledToFit().frame(width: 36, height: 36)
      .clipShape(RoundedRectangle(cornerRadius: 9))
      .accessibilityHidden(true)
  }
}
struct Status: View {
  let text: String
  @Environment(\.accessibilityReduceMotion) var reduce
  var body: some View {
    HStack(spacing: 6) {
      Circle().frame(width: 7, height: 7)
      Text(text).font(.subheadline)
    }
    .foregroundStyle(text == "Verified" ? Color.good : text == "Needs check" ? .blocked : .action)
    .contentTransition(.opacity)
    .animation(.easeInOut(duration: reduce ? 0.12 : 0.2), value: text)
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
              Image("QuoteDeskMark").resizable().scaledToFit().frame(width: 56, height: 56)
                .clipShape(RoundedRectangle(cornerRadius: 16)).accessibilityHidden(true)
              VStack(spacing: 8) {
                Text("Compare costs").font(.largeTitle.weight(.semibold)).accessibilityAddTraits(
                  .isHeader)
                Text("and see the catch").font(.title3).foregroundStyle(Color.muted)
              }.multilineTextAlignment(.center)
              VStack(spacing: 0) {
                ForEach(
                  Category.allCases.filter { desk.category == nil || $0 == desk.category },
                  id: \.self
                ) { category in
                  Button {
                    desk.draft = "Compare " + category.title.lowercased() + " for "
                  } label: {
                    HStack(spacing: 12) {
                      Image(systemName: category.icon).frame(width: 24)
                      Text(category.title)
                      Spacer()
                      Image(systemName: "arrow.up.right").foregroundStyle(Color.muted)
                    }.padding(.horizontal, 16).frame(minHeight: 48).contentShape(Rectangle())
                  }.buttonStyle(.plain)
                  if desk.category == nil && category != Category.allCases.last {
                    Divider().padding(.leading, 52)
                  }
                }
              }.background(Color.paper, in: RoundedRectangle(cornerRadius: 16))
                .frame(maxWidth: 360).padding(.top, 8)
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
    }.background(Color.canvas).safeAreaInset(edge: .bottom, spacing: 0) { Composer() }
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
      Text(
        rows.count == 1
          ? "\(rand(low)) / month"
          : "\(rand(low)) – \(rand(high)) · \(rand(high-low)) monthly spread"
      )
      .monospacedDigit().foregroundStyle(Color.muted)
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
