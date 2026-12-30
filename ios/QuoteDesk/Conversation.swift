import SwiftUI

struct Composer: View {
  @Environment(Desk.self) var desk
  @Environment(\.dynamicTypeSize) var type
  @FocusState var focus: Bool
  var body: some View {
    @Bindable var store = desk
    VStack(alignment: .leading, spacing: 4) {
      if desk.current == nil {
        ScrollView(.horizontal) {
          HStack(spacing: 8) {
            Menu {
              ForEach(Category.allCases, id: \.self) { category in
                Button {
                  let prefix = "Compare " + category.title.lowercased() + " for "
                  if desk.draft.isEmpty {
                    desk.draft = prefix
                  } else {
                    desk.draft += " " + category.title.lowercased()
                  }
                  focus = true
                } label: {
                  Label(category.title, systemImage: category.icon)
                }
              }
            } label: {
              HStack(spacing: 8) {
                Label("Compare", systemImage: "plus.square")
                Image(systemName: "chevron.down").font(.caption)
              }.padding(.horizontal, 12).frame(minHeight: 44).background(Color.paper, in: Capsule())
            }
            Button {
              desk.panel = .bookmarks
            } label: {
              Label("Saved checks", systemImage: "bookmark")
                .padding(.horizontal, 12).frame(minHeight: 44).background(
                  Color.paper, in: Capsule())
            }
          }.font(.subheadline.weight(.medium)).foregroundStyle(Color.ink)
        }.scrollIndicators(.hidden).padding(.bottom, 8)
      }
      if let message = desk.voice.message {
        Text(message).foregroundStyle(Color.muted).padding(.horizontal, 12)
      }
      VStack(spacing: 0) {
        let prompt = desk.voice.listening ? "Listening…" :
          (type.isAccessibilitySize ? "Ask here" : "Ask about cover or costs")
        TextField(
          prompt, text: $store.draft, prompt: Text(prompt).foregroundColor(Color.muted),
          axis: .vertical
        )
        .lineLimit(1...5).focused($focus).padding(.horizontal, 16).padding(.top, 12)
        .accessibilityLabel("Comparison details")
        HStack(spacing: 4) {
          if desk.current != nil {
            Button {
              desk.panel = .bookmarks
            } label: {
              Image(systemName: "bookmark").frame(width: 44, height: 44)
            }.accessibilityLabel("Saved checks")
          }
          Button {
            desk.panel = .voice
          } label: {
            Image(systemName: desk.voice.mode ? "waveform.circle.fill" : "waveform.circle").frame(
              width: 44, height: 44)
          }.accessibilityLabel("Voice settings")
          Spacer(minLength: 0)
          Button {
            if desk.voice.busy { desk.voice.stop() } else { desk.dictate() }
          } label: {
            if desk.voice.busy {
              Image(systemName: "stop.circle.fill").font(.title).foregroundStyle(Color.blocked)
                .frame(width: 44, height: 44)
            } else {
              Image(systemName: "mic").frame(width: 44, height: 44)
            }
          }.accessibilityLabel(desk.voice.busy ? "Stop" : "Speak")
          Button {
            focus = false
            desk.send()
          } label: {
            Image(systemName: "arrow.up.circle.fill").font(.title).frame(width: 44, height: 44)
          }.accessibilityLabel("Send").disabled(
            desk.draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
              || desk.running != nil)
        }.padding(.horizontal, 4)
      }.background(Color.paper, in: RoundedRectangle(cornerRadius: 24))
        .overlay {
          RoundedRectangle(cornerRadius: 24).stroke(Color.muted.opacity(0.18), lineWidth: 1)
            .allowsHitTesting(false)
        }
        .shadow(color: .black.opacity(0.06), radius: 8, y: 4)
    }.padding(.horizontal, 16).padding(.vertical, 8).background(
      desk.current == nil ? Color.mist : Color.canvas)
  }
}

struct Conversation: View {
  @Environment(Desk.self) var desk
  var body: some View {
    ScrollViewReader { reader in
      ScrollView {
        if let id = desk.current, let thread = desk.threads[id] {
          LazyVStack(alignment: .leading, spacing: 24) {
            if thread.turns.isEmpty {
              Text("Review the details below, then send when you’re ready.").foregroundStyle(
                Color.muted)
            }
            ForEach(thread.turns) { turn in
              VStack(alignment: .leading, spacing: 16) {
                if !turn.prompt.isEmpty {
                  Text(turn.prompt).padding(12).background(
                    Color.mist, in: RoundedRectangle(cornerRadius: 16)
                  )
                  .frame(maxWidth: .infinity, alignment: .trailing)
                }
                let busy = desk.running == id && thread.turns.last?.id == turn.id
                if busy { ProgressView("Checking rates").accessibilityLabel("Checking rates") }
                ForEach(turn.reply.notices.indices, id: \.self) { index in
                  Text(turn.reply.notices[index])
                }
                OfferList(quotes: turn.reply.quotes, busy: busy)
                if turn.reply.checked {
                  ForEach(turn.reply.totals, id: \.self) {
                    Text($0).font(.headline).monospacedDigit()
                  }
                }
                if !turn.reply.text.isEmpty { Text(turn.reply.text).textSelection(.enabled) }
                if !turn.reply.caveats.isEmpty {
                  DisclosureGroup("Assumptions and limits") {
                    ForEach(turn.reply.caveats.indices, id: \.self) { i in
                      Text(turn.reply.caveats[i]).frame(maxWidth: .infinity, alignment: .leading)
                        .padding(.top, 8)
                    }
                  }
                }
                if let issue = turn.issue {
                  Text("Incomplete · " + issue).foregroundStyle(Color.blocked)
                  if turn.prompt.isEmpty {
                    Button("Start again") { desk.start() }
                  } else if thread.turns.last?.id == turn.id {
                    Button { desk.run(id, replay: false) } label: {
                      Text("Retry").frame(minWidth: 44, minHeight: 44)
                    }.disabled(desk.running != nil)
                  }
                }
              }.id(turn.id)
            }
            ForEach(
              desk.archive.checks.filter { c in
                c.eligible && thread.latest.contains(where: { $0.shape == c.shape })
              }
            ) { check in
              VStack(alignment: .leading) {
                Text("Save these details for next time?").font(.headline)
                Text(check.shape.title)
                HStack {
                  Button("Save this check") { change(check, true) }
                  Spacer()
                  Button("Not now") { change(check, false) }
                }.frame(minHeight: 44)
              }.padding(16).background(Color.mist, in: RoundedRectangle(cornerRadius: 16))
            }
          }.padding(desk.regular ? 24 : 16)
            .onChange(of: thread.turns.last?.id) { _, next in
              if let next { reader.scrollTo(next, anchor: .top) }
            }
        }
      }.scrollDismissesKeyboard(.interactively)
    }
    .background(Color.paper).navigationTitle("Comparison").navigationBarTitleDisplayMode(.inline)
    .safeAreaInset(edge: .bottom, spacing: 0) { Composer() }
    .toolbar {
      if desk.regular {
        ToolbarItem(placement: .topBarLeading) { Button("Desk") { desk.current = nil } }
      }
      ToolbarItem(placement: .topBarTrailing) {
        Button {
          desk.show(.shelf)
        } label: {
          Image(systemName: "square.stack")
        }.accessibilityLabel("Compare shelf")
      }
      ToolbarItem(placement: .topBarTrailing) {
        Button {
          desk.start()
        } label: {
          Image(systemName: "square.and.pencil")
        }.accessibilityLabel("New comparison")
      }
    }
  }
  func change(_ check: Check, _ keep: Bool) {
    guard let i = desk.archive.checks.firstIndex(where: { $0.id == check.id }) else { return }
    if keep {
      desk.archive.checks[i].kept = .now
    } else {
      desk.archive.checks[i].later = Date.now.addingTimeInterval(30 * 86400)
    }
  }
}

struct Conditions: View {
  let q: Quote
  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      Label("The catch", systemImage: "exclamationmark.circle").font(.headline)
        .foregroundStyle(Color.caution)
      Text(q.conditions).fixedSize(horizontal: false, vertical: true)
      ForEach(Quote.riskKeys, id: \.self) { key in
        if let amount = q.facts[key] {
          LabeledContent(q.riskLabel(key)) {
            Text(amount).monospacedDigit().fontWeight(.medium).foregroundStyle(Color.ink)
          }
        }
      }
    }.padding(12).frame(maxWidth: .infinity, alignment: .leading).background(
      Color.mist, in: RoundedRectangle(cornerRadius: 12))
  }
}

// Compare like periods only when every displayed quote has a verified premium.
private struct OfferList: View {
  @Environment(\.dynamicTypeSize) var type
  let quotes: [Quote]
  let busy: Bool
  @State private var annual = false

  var body: some View {
    let canSwitch = !busy && !quotes.isEmpty && quotes.allSatisfy { $0.verified && $0.yearly != nil }
    if canSwitch {
      if type.isAccessibilitySize {
        ForEach([false, true], id: \.self) { yearly in
          Button {
            annual = yearly
          } label: {
            Label(yearly ? "Annual" : "Monthly", systemImage: annual == yearly ? "checkmark.circle.fill" : "circle")
              .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
          }.accessibilityAddTraits(annual == yearly ? .isSelected : [])
        }
      } else {
        Picker("Premium period", selection: $annual) {
          Text("Monthly").tag(false)
          Text("Annual").tag(true)
        }.pickerStyle(.segmented).frame(minHeight: 44)
      }
    }
    ForEach(quotes) { quote in
      Offer(quote: quote, busy: busy, annual: canSwitch && annual)
    }
  }
}

struct Price: View {
  @Environment(\.deskReduceMotion) private var reduce
  var annual = false
  let q: Quote
  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text(q.shape.title).foregroundStyle(Color.muted)
      ForEach(q.inputs, id: \.self) { input in
        Text(input).padding(.horizontal, 10).padding(.vertical, 5).background(
          Color.mist, in: RoundedRectangle(cornerRadius: 8))
      }
      let premium = annual && q.verified ? q.yearly : nil
      Text(rand(premium ?? q.monthly) + (premium == nil ? " / month" : " / year in premiums"))
        .accessibilityIdentifier("price-" + q.product)
        .monospacedDigit().font(.title3.weight(.semibold))
        .contentTransition(.opacity)
        .animation(reduce ? nil : .easeOut(duration: 0.15), value: premium)
      ForEach(["Total repayable", "Total cost of credit"], id: \.self) { label in
        if let value = q.facts[label] { Text(label + " " + value).monospacedDigit() }
      }
    }
  }
}

struct Offer: View {
  @Environment(Desk.self) var desk
  let quote: Quote
  let busy: Bool
  let annual: Bool
  var body: some View {
    let q = quote
    VStack(alignment: .leading, spacing: 12) {
      Text(q.provider + " · " + q.name).font(.headline).accessibilityAddTraits(.isHeader)
      Conditions(q: q)
      Status(text: busy ? "Checking" : q.verified ? "Verified" : "Needs check")
      if !busy && !q.verified {
        Text(
          "We couldn’t verify this comparison against the recorded rates. Re-price before locking."
        ).foregroundStyle(Color.blocked)
      }
      Price(annual: annual, q: q)
      if q.verified,
        let total = q.facts["Plan year including care"] ?? q.facts["Annual cost"]
          ?? q.yearly.map(rand)
      {
        Button {
          desk.show(.annual(q))
        } label: {
          Label(annual ? "Annual breakdown" : total + " / year", systemImage: "calendar").frame(minHeight: 44)
        }
      }
      Button {
        desk.show(.source(q))
      } label: {
        Label {
          VStack(alignment: .leading, spacing: 4) {
            Text(q.source.isEmpty ? "Rate details" : "View source")
            if !q.effective.isEmpty {
              Text("Effective " + q.effective).foregroundStyle(Color.muted)
            }
          }
        } icon: {
          Image(systemName: "doc.text.magnifyingglass")
        }.frame(minHeight: 44).multilineTextAlignment(.leading)
      }
      if !busy {
        HStack(spacing: 16) {
          if q.verified {
            let saved = desk.archive.shelf.contains { $0.id == q.id }
            Button {
              desk.toggle(q)
            } label: {
              Label(
                saved ? "Remove" : "Compare",
                systemImage: saved ? "minus.circle" : "plus.circle"
              ).frame(minHeight: 44)
            }.accessibilityIdentifier("save-" + q.product)
              .accessibilityLabel((saved ? "Remove " : "Compare ") + q.provider + " " + q.name)
            if saved && (!desk.regular || desk.detail != nil) {
              Spacer(minLength: 0)
              Button {
                desk.show(.shelf)
              } label: {
                Label("View shelf", systemImage: "square.stack").frame(minHeight: 44)
              }
            }
          } else {
            Button("Re-price") { desk.start(q.shape.prompt) }.frame(minHeight: 44)
          }
        }
        Button(desk.proposal(q) == nil ? "Lock Quote" : "View decision") { desk.open(q) }
          .buttonStyle(Primary()).disabled(!q.verified)
          .accessibilityIdentifier("decision-" + q.product)
      }
      Divider().padding(.top, 8)
    }
  }
}
