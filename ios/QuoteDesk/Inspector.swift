import PDFKit
import SwiftUI

struct Inspector: View {
  @Environment(Desk.self) var desk
  let item: Detail
  var body: some View {
    Group {
      switch item {
      case .shelf: Shelf()
      case .diff(let quotes): Differences(rows: quotes)
      case .schedule(let proposal): Schedule(proposal: proposal)
      case .source(let q), .annual(let q):
        ScrollView {
          VStack(alignment: .leading, spacing: 16) {
            Text(q.provider + " · " + q.name).font(.title2.bold())
            Conditions(q: q)
            Price(q: q)
            if case .annual = item, q.verified {
              if let yearly = q.yearly { Text("Annual premiums " + rand(yearly)).font(.headline) }
              ForEach(
                ["Estimated annual shortfall", "Plan year including care", "Annual cost"],
                id: \.self
              ) { key in
                if let value = q.facts[key] { Text(key + " " + value).monospacedDigit() }
              }
            }
            Heading("Rate source")
            Text(q.provenance).textSelection(.enabled)
            if let url = URL(string: q.source), url.scheme == "https", url.host != nil {
              Link("Open published source", destination: url).frame(minHeight: 44)
            } else {
              Text("No published link supplied. Check current terms with the provider.")
            }
            let keys = q.facts.keys.sorted().filter { key in
              if Quote.riskKeys.contains(key) || ["Total repayable", "Total cost of credit"].contains(key) {
                return false
              }
              if case .annual = item, ["Estimated annual shortfall", "Plan year including care", "Annual cost"].contains(key) {
                return false
              }
              return q.verified || !key.lowercased().contains("annual") && !key.contains("Plan year")
            }
            if !keys.isEmpty {
              DisclosureGroup("Calculation details and benefits") {
                ForEach(keys, id: \.self) { key in
                  Divider()
                  LabeledContent(key, value: q.facts[key] ?? "").monospacedDigit().padding(.vertical, 8)
                }
              }
            }
          }.padding(24)
        }
      }
    }.background(Color.paper).navigationTitle(item.id).navigationBarTitleDisplayMode(.inline)
      .toolbar {
        ToolbarItem(placement: .topBarLeading) {
          if !desk.regular {
            Button("Close") { desk.full = nil }
          } else if case .shelf = item {
            EmptyView()
          } else {
            Button("Shelf") { desk.detail = nil }
          }
        }
      }
  }
}

struct Shelf: View {
  @Environment(Desk.self) var desk
  @State private var clear = false
  var groups: [[Quote]] {
    let byShape = Dictionary(grouping: desk.archive.shelf) { q in
      q.verified && q.shape.complete ? q.group : q.id
    }
    return byShape.keys.sorted().compactMap { key in
      byShape[key]?.sorted { $0.monthly < $1.monthly }
    }
  }
  var body: some View {
    if groups.isEmpty {
      ContentUnavailableView {
        Label("Compare your options", systemImage: "square.stack")
      } description: {
        Text(
          "Choose Compare below a verified quote. Your shortlist stays on this device for 30 days.")
      } actions: {
        Button(desk.current == nil ? "New comparison" : "Return to thread") {
          desk.full = nil
          if desk.current == nil { desk.start() } else { desk.detail = nil }
        }
      }
    } else {
      ScrollView {
        LazyVStack(alignment: .leading, spacing: 24) {
          ForEach(groups, id: \.first?.id) { rows in
            if let first = rows.first {
              Text(first.shape.title).font(.title3.bold())
              if rows.count > 1 {
                Button("Compare terms") { desk.show(.diff(rows)) }.buttonStyle(Primary())
              }
              ForEach(rows) { q in
                VStack(alignment: .leading, spacing: 10) {
                  Divider()
                  Text(q.provider + " · " + q.name).font(.headline)
                  Conditions(q: q)
                  Text(rand(q.monthly) + " / month").font(.title3).monospacedDigit()
                  if q.id == first.id && rows.count > 1 {
                    Spread(rows: rows)
                  } else if q.monthly > first.monthly {
                    Text("+\(rand(q.monthly-first.monthly)) vs \(first.provider) \(first.name)")
                      .foregroundStyle(Color.muted)
                  }
                  Button("Remove") { desk.toggle(q) }.frame(minHeight: 44)
                  Button(desk.proposal(q) == nil ? "Lock Quote" : "View decision") { desk.open(q) }
                    .buttonStyle(Primary()).disabled(!q.verified)
                }
              }
            }
          }
        }.padding(16)
      }
      .toolbar { ToolbarItem(placement: .topBarTrailing) { Button("Clear") { clear = true } } }
      .confirmationDialog("Clear all saved quotes?", isPresented: $clear) {
        Button("Clear shelf", role: .destructive) { desk.archive.shelf.removeAll() }
      }
    }
  }
}

struct Differences: View {
  let rows: [Quote]
  @Environment(\.dynamicTypeSize) var type
  var fields: [String] {
    var names = Set(rows.flatMap { $0.facts.keys })
    if rows.first?.category == .medical {
      names.formUnion(["Hospital network", "Waiting periods", "Day-to-day limits"])
    }
    names.insert("Exclusions")
    return ["The catch"] + names.sorted() + ["Monthly amount"]
  }
  func value(_ key: String, _ q: Quote) -> String {
    switch key {
    case "The catch": q.conditions
    case "Monthly amount": rand(q.monthly)
    default: q.facts[key] ?? "Not sourced"
    }
  }
  var body: some View {
    GeometryReader { bounds in
      let stack = type.isAccessibilitySize || bounds.size.width < CGFloat(rows.count) * 164 + 24
      ScrollView {
        VStack(alignment: .leading, spacing: 16) {
          ForEach(fields, id: \.self) { key in
            let differs = Set(rows.map { value(key, $0) }).count > 1
            Text(key + (differs ? " · Differs" : "")).font(.headline).foregroundStyle(
              differs ? Color.caution : .ink)
            let layout =
              stack
              ? AnyLayout(VStackLayout(alignment: .leading, spacing: 16))
              : AnyLayout(HStackLayout(alignment: .top, spacing: 16))
            layout {
              ForEach(rows) { q in
                VStack(alignment: .leading, spacing: 8) {
                  Text(q.provider + " · " + q.name).font(.subheadline.bold())
                  Text(value(key, q)).monospacedDigit().fixedSize(horizontal: false, vertical: true)
                }.frame(maxWidth: .infinity, alignment: .leading)
                  .accessibilityElement(children: .combine).accessibilityHint(key)
              }
            }
            Divider()
          }
          Text("Check missing terms with the provider before choosing.").frame(
            maxWidth: 320, alignment: .leading)
        }.padding(16)
      }.accessibilityIdentifier("terms")
    }
  }
}

struct DecisionView: View {
  @Environment(Desk.self) var desk
  let quote: Quote
  @State private var consent = false
  @State private var pdf = false
  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 16) {
        Text(quote.provider + " · " + quote.name).font(.title2.bold())
        Conditions(q: quote)
        Price(q: quote)
        Text(
          "Final terms require underwriting. Credit also requires an NCA affordability assessment.")
        if let error = desk.decisionError { Text(error).foregroundStyle(Color.blocked) }
        if let p = desk.proposal(quote) {
          Text(p.id).font(.footnote.monospaced()).textSelection(.enabled)
          if let reference = p.reference {
            Text("Policy reference").font(.headline)
            Text(reference).textSelection(.enabled)
          } else {
            TimelineView(.periodic(from: .now, by: 1)) { tick in
              let seconds = max(0, Int(ceil(p.expiry.timeIntervalSince(tick.date))))
              if seconds > 0 || p.uncertain {
                if p.uncertain && !desk.sending {
                  Text("Confirmation uncertain. Retrying may complete the original decision.")
                } else {
                  Text(String(format: "Expires in %02d:%02d", seconds / 60, seconds % 60))
                    .monospacedDigit()
                }
                Toggle("I accept these terms and consent to confirmation.", isOn: $consent)
                  .accessibilityIdentifier("consent")
                Button(
                  p.uncertain
                    ? "Retry confirmation"
                    : quote.category == .credit ? "Confirm request" : "Bind cover"
                ) {
                  Task { await desk.bind(p, consent: consent) }
                }.buttonStyle(Primary()).disabled(!consent || desk.sending)
                  .accessibilityIdentifier("confirm")
              } else {
                Text("Expired. Review a fresh proposal to continue.").foregroundStyle(Color.blocked)
                  .onAppear { consent = false }
                lockButton("Lock again")
              }
            }
          }
          Button("Preview PDF schedule") { pdf = true }.frame(minHeight: 44)
            .fullScreenCover(isPresented: $pdf) {
              NavigationStack {
                Schedule(proposal: p).navigationTitle("Quote schedule")
                  .navigationBarTitleDisplayMode(.inline)
                  .toolbar { Button("Close") { pdf = false } }
              }
            }
          if desk.regular {
            Button("Show in inspector") {
              desk.panel = nil
              desk.show(.schedule(p))
            }.frame(minHeight: 44)
          }
        } else {
          lockButton("Lock Quote")
        }
        if desk.sending { ProgressView("Checking decision") }
      }.padding(16)
    }
  }
  func lockButton(_ title: String) -> some View {
    Button(title) {
      consent = false
      Task { await desk.lock(quote) }
    }
    .buttonStyle(Primary()).disabled(!quote.verified || desk.sending)
    .accessibilityIdentifier("propose")
  }
}

struct Schedule: View {
  let proposal: Proposal
  @Environment(\.scenePhase) var phase
  @State private var document: PDFDocument?
  @State private var failed = false
  var body: some View {
    Group {
      if phase != .active {
        Color.canvas
      } else if let document {
        PreviewPDF(document: document)
      } else if failed {
        Button("Retry preview") { render() }
      } else {
        ProgressView()
      }
    }.onChange(of: proposal.id, initial: true) { _, _ in render() }
  }
  func render() {
    let q = proposal.quote
    let renderer = UIGraphicsPDFRenderer(bounds: CGRect(x: 0, y: 0, width: 595, height: 842))
    var lines = [
      "QuoteDesk   /   Quote schedule", q.provider + " · " + q.name, "The catch", q.catchText,
      q.shape.title,
    ]
    lines += q.inputs
    lines.append(rand(q.monthly) + " / month")
    if let yearly = q.yearly { lines.append("Annual premiums " + rand(yearly)) }
    lines += q.facts.keys.sorted().map { $0 + "   " + (q.facts[$0] ?? "") }
    lines += [
      q.provenance, q.source, q.product, "Turn " + q.turn, "Decision " + proposal.id,
      "Proposal expiry " + proposal.expiry.formatted(),
      proposal.reference.map { "Policy reference " + $0 } ?? "Proposal only",
      "Final terms require underwriting. Credit requires an NCA affordability assessment.",
    ]
    let bytes = renderer.pdfData { context in
      context.beginPage()
      var y: CGFloat = 40
      for (index, line) in lines.enumerated() where !line.isEmpty {
        let font = index < 3 ? UIFont.boldSystemFont(ofSize: 18) : UIFont.systemFont(ofSize: 13)
        let text = NSAttributedString(
          string: line, attributes: [.font: font, .foregroundColor: UIColor.black])
        let height = ceil(
          text.boundingRect(
            with: CGSize(width: 515, height: 10000),
            options: [.usesLineFragmentOrigin, .usesFontLeading], context: nil
          ).height)
        if y + height > 802 {
          context.beginPage()
          y = 40
        }
        text.draw(in: CGRect(x: 40, y: y, width: 515, height: height + 2))
        y += height + 12
      }
    }
    document = PDFDocument(data: bytes)
    failed = document == nil
  }
}
struct PreviewPDF: UIViewRepresentable {
  let document: PDFDocument
  func makeUIView(context: Context) -> PDFView {
    let view = PDFView()
    view.autoScales = true
    return view
  }
  func updateUIView(_ view: PDFView, context: Context) {
    if view.document !== document { view.document = document }
  }
}
