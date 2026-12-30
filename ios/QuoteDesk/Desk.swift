import SwiftUI
import UserNotifications

struct Check: Codable, Identifiable {
  let shape: Shape
  var id: String { shape.id }
  var dates = [Date]()
  var kept: Date?
  var later: Date?
  var eligible: Bool {
    kept == nil && dates.count >= 3 && (later ?? .distantPast) <= Date.now
  }
}

struct Proposal: Identifiable, Codable {
  let id: String
  let quote: Quote
  let expiry: Date
  var reference: String?
  var uncertain = false
  var active: Bool { expiry > .now && reference == nil }
}

struct Archive: Codable {
  var checks = [Check]()
  var shelf = [Quote]()
  var pendingChat: String?
  var proposals = [Proposal]()
  mutating func prune() {
    let month = Date.now.addingTimeInterval(-30 * 86400)
    let quarter = Date.now.addingTimeInterval(-90 * 86400)
    shelf.removeAll { $0.saved < month }
    proposals.removeAll { $0.expiry < month }
    for index in checks.indices {
      checks[index].dates.removeAll { $0 < quarter }
      if let date = checks[index].kept, date < quarter { checks[index].kept = nil }
    }
    checks.removeAll { $0.kept == nil && $0.dates.isEmpty }
  }
  static var file: URL {
    #if QD_VISUAL_REVIEW && targetEnvironment(simulator)
    if let run = ProcessInfo.processInfo.environment["QD_RUN"] {
      return URL.applicationSupportDirectory.appending(path: "review-\(run).json")
    }
    #endif
    return URL.applicationSupportDirectory.appending(path: "QuoteDesk-v1.json")
  }
  static func read() -> Archive {
    guard let bytes = try? Data(contentsOf: file),
      var saved = try? JSONDecoder().decode(Self.self, from: bytes)
    else { return Archive() }
    saved.prune()
    return saved
  }
  func write() throws {
    var folder = Self.file.deletingLastPathComponent()
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    var attributes = URLResourceValues()
    attributes.isExcludedFromBackup = true
    try folder.setResourceValues(attributes)
    try JSONEncoder().encode(self).write(
      to: Self.file, options: [.atomic, .completeFileProtection])
  }
}

struct Turn: Identifiable {
  let id = UUID()
  var prompt: String
  var reply = Reply()
  var issue: String?
}

struct Thread: Identifiable {
  let id: String
  var turns = [Turn]()
  var draft = ""
  var latest: [Quote] { turns.last?.reply.quotes ?? [] }
  var title: String { latest.first?.shape.title ?? turns.first?.prompt ?? "New comparison" }
}

enum Detail: Identifiable {
  case shelf
  case diff([Quote])
  case source(Quote)
  case annual(Quote)
  case schedule(Proposal)
  var id: String {
    switch self {
    case .shelf: "Compare shelf"
    case .diff: "Compare terms"
    case .source: "Rate source"
    case .annual: "Annual cost"
    case .schedule: "Quote schedule"
    }
  }
}
enum Panel: String, Identifiable {
  case bookmarks = "Saved checks"
  case voice = "Voice settings"
  case alerts = "Notifications"
  case settings = "Settings"
  case decision = "Lock Quote"
  var id: String { rawValue }
}

@MainActor @Observable
final class Desk {
  var archive = Archive.read() {
    didSet {
      do { try archive.write() } catch { warning = "Couldn’t save changes on this device." }
    }
  }
  var threads = [String: Thread]()
  var order = [String]()
  var current: String?
  var homeDraft = ""
  var running: String?
  var category: Category?
  var grouped = false
  var panel: Panel?
  var detail: Detail?
  var full: Detail?
  var warning: String?
  var selected: Quote?
  var sending = false
  var decisionError: String?
  var voice = Voice()
  var regular = false
  var alertsEnabled = UserDefaults.standard.bool(forKey: "alerts")
  @ObservationIgnored var task: Task<Void, Never>?
  var draft: String {
    get { current.flatMap { threads[$0]?.draft } ?? homeDraft }
    set {
      if let current { threads[current]?.draft = newValue } else { homeDraft = newValue }
    }
  }
  func show(_ destination: Detail) {
    if regular { detail = destination } else { full = destination }
  }
  func resize(_ wide: Bool) {
    regular = wide
    if wide, let full {
      detail = full
      self.full = nil
    }
    if !wide, let detail {
      full = detail
      self.detail = nil
    }
  }
  func start(_ text: String = "") {
    let id = UUID().uuidString
    threads[id] = Thread(id: id, draft: text)
    order.insert(id, at: 0)
    current = id
  }
  func send() {
    let prompt = draft.trimmingCharacters(in: .whitespacesAndNewlines)
    guard running == nil, !prompt.isEmpty else { return }
    voice.stop()
    draft = ""
    if current == nil { start() }
    guard let id = current else { return }
    threads[id]?.turns.append(Turn(prompt: prompt))
    run(id, replay: false)
  }
  func run(_ id: String, replay: Bool) {
    guard running == nil, let thread = threads[id], let index = thread.turns.indices.last else {
      return
    }
    running = id
    archive.pendingChat = id
    threads[id]?.turns[index].issue = nil
    task = Task {
      defer { if !Task.isCancelled { running = nil } }
      do {
        var reply = try await API.stream(
          chat: id, history: thread.turns.map(\.prompt), resume: replay
        ) { partial in
          if !Task.isCancelled { self.threads[id]?.turns[index].reply = partial }
        }
        if !reply.quotes.isEmpty {
          let receipt = try? await API.verify(chat: id, turn: reply.turn)
          reply.check(receipt ?? [:])
        }
        try Task.checkCancellation()
        threads[id]?.turns[index].reply = reply
        archive.pendingChat = nil
        if reply.checked {
          for shape in Set(reply.quotes.map(\.shape)) where shape.complete {
            if let i = archive.checks.firstIndex(where: { $0.shape == shape }) {
              archive.checks[i].dates.append(.now)
            } else {
              archive.checks.append(Check(shape: shape, dates: [.now]))
            }
          }
        }
        if replay && !reply.quotes.isEmpty && alertsEnabled {
          await notify("Comparison ready", id: id, after: 1)
        }
        if current == id && voice.mode {
          let spoken = reply.quotes.map { q in
            "\(q.name). \(q.catchText). "
              + (q.verified ? "\(rand(q.monthly)) per month." : "Needs check.")
          }
          voice.play(([reply.text] + reply.notices + spoken).joined(separator: " ")) {
            [weak self] in
            guard let self, self.current == id else { return }
            self.dictate()
          }
        }
      } catch {
        guard !Task.isCancelled else { return }
        let issue: String
        switch (error as? URLError)?.code {
        case .notConnectedToInternet:
          issue = "You’re offline. Reconnect and retry."
        case .networkConnectionLost, .timedOut:
          issue = "The connection dropped. Check your connection and retry."
        default:
          issue = error.localizedDescription
        }
        threads[id]?.turns[index].issue = issue
        // Keep a replayable ID through transient network failures, including
        // when the first foreground replay itself was offline.
        if error is API.Problem { archive.pendingChat = nil }
      }
    }
  }
  func dictate() {
    let original = draft
    let id = current
    voice.listen { [weak self] words in
      guard let self, self.current == id else { return }
      self.draft = original + (original.isEmpty ? "" : " ") + words
    }
  }
  func background() {
    voice.reset()
    task?.cancel()
    running = nil
  }
  func restore() {
    archive.prune()
    guard let id = archive.pendingChat, running == nil else { return }
    if threads[id] == nil {
      threads[id] = Thread(id: id, turns: [Turn(prompt: "")])
      order.insert(id, at: 0)
      current = id
    }
    run(id, replay: true)
  }
  func toggle(_ q: Quote) {
    if archive.shelf.contains(where: { $0.id == q.id }) {
      archive.shelf.removeAll { $0.id == q.id }
    } else {
      var stored = q
      stored.saved = .now
      archive.shelf.append(stored)
    }
  }
  func proposal(_ q: Quote) -> Proposal? {
    archive.proposals.first { $0.quote.id == q.id }
  }
  func open(_ q: Quote) {
    selected = q
    decisionError = nil
    panel = .decision
  }
  func lock(_ q: Quote) async {
    guard q.verified, !sending else { return }
    sending = true
    defer { sending = false }
    do {
      let response = try await API.json(
        "decision", ["action": "propose", "chatId": q.chat, "turnId": q.turn, "quote": q.body])
      guard let evidence = response["evidence"] as? Object, evidence.string("turnId") == q.turn,
        evidence["ok"] as? Bool == true, let row = response["quote"] as? Object, q.matches(row),
        let at = response["at"] as? Double, let uuid = response["decisionId"] as? String,
        UUID(uuidString: uuid) != nil
      else { throw URLError(.cannotParseResponse) }
      let proposal = Proposal(
        id: uuid, quote: q, expiry: Date(timeIntervalSince1970: at / 1000 + 600))
      archive.proposals.insert(proposal, at: 0)
      decisionError = nil
      if alertsEnabled && proposal.expiry.timeIntervalSinceNow > 60 {
        await notify(
          "Proposal expiring", id: uuid, after: proposal.expiry.timeIntervalSinceNow - 60)
      }
    } catch { decisionError = error.localizedDescription }
  }
  func bind(_ p: Proposal, consent: Bool) async {
    guard consent, p.active || p.uncertain, !sending,
      let i = archive.proposals.firstIndex(where: { $0.id == p.id })
    else { return }
    sending = true
    archive.proposals[i].uncertain = true
    defer { sending = false }
    do {
      // Confirming the same UUID is idempotent at the decision store.
      let result = try await API.json(
        "decision",
        ["action": "confirm", "consent": true, "decisionId": p.id, "callbackRequested": false])
      guard let reference = result["reference"] as? String, !reference.isEmpty else {
        throw URLError(.cannotParseResponse)
      }
      if let index = archive.proposals.firstIndex(where: { $0.id == p.id }) {
        archive.proposals[index].reference = reference
        archive.proposals[index].uncertain = false
      }
      UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [p.id])
      decisionError = nil
    } catch let problem as API.Problem where problem.status == 409 {
      if let index = archive.proposals.firstIndex(where: { $0.id == p.id }) {
        archive.proposals[index].uncertain = false
      }
      decisionError = problem.message
    } catch {
      decisionError = "Confirmation uncertain. Retry this same decision to check its outcome."
    }
  }
  func notify(_ title: String, id: String, after: TimeInterval) async {
    let content = UNMutableNotificationContent()
    content.title = title
    content.body = "Open QuoteDesk to review."
    let trigger = UNTimeIntervalNotificationTrigger(timeInterval: max(1, after), repeats: false)
    try? await UNUserNotificationCenter.current().add(
      UNNotificationRequest(identifier: id, content: content, trigger: trigger))
  }
}
