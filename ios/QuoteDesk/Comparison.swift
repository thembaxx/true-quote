import Foundation

typealias Object = [String: Any]

func rand(_ amount: Decimal) -> String {
  let number = NumberFormatter()
  // Group even four-digit amounts, matching the supplied rate text.
  number.locale = Locale(identifier: "en_US_POSIX")
  number.numberStyle = .decimal
  number.usesGroupingSeparator = true
  number.groupingSize = 3
  number.groupingSeparator = "\u{202F}"
  number.decimalSeparator = "."
  number.maximumFractionDigits = 2
  if Decimal(NSDecimalNumber(decimal: amount).int64Value) != amount {
    number.minimumFractionDigits = 2
  }
  return "R" + (number.string(from: amount as NSDecimalNumber) ?? "\(amount)")
}

enum Category: String, Codable, CaseIterable {
  case medical, insurance, credit
  var title: String {
    switch self {
    case .medical: "Medical aid"
    case .insurance: "Insurance"
    case .credit: "Personal loans"
    }
  }
  var icon: String {
    switch self {
    case .medical: "cross.case"
    case .insurance: "shield"
    case .credit: "banknote"
    }
  }
}

extension Dictionary where Key == String, Value == Any {
  func money(_ key: String) -> Decimal? {
    guard let n = self[key] as? NSNumber else { return nil }
    return Decimal(string: n.stringValue)
  }
  func string(_ key: String) -> String { self[key] as? String ?? "" }
}

struct Shape: Codable, Hashable, Identifiable {
  let category: Category
  let slots: [String: String]
  var id: String { category.rawValue + slots.keys.sorted().map { "|\($0)=\(slots[$0]!)" }.joined() }
  var title: String {
    let product = slots["product"].map { $0.capitalized + " cover" } ?? category.title
    return
      ([product]
      + Self.fields.compactMap { key, label in
        guard let value = slots[key] else { return nil }
        if key.hasSuffix("Zar"), let amount = Decimal(string: value) { return rand(amount) }
        if key == "termMonths" { return "\(value) months" }
        return "\(label) \(value)"
      }).joined(separator: " · ")
  }
  static let fields = [
    ("adults", "Adults"), ("children", "Children"), ("childAges", "Child ages"),
    ("sumInsuredZar", "Cover"), ("principalZar", "Loan"), ("termMonths", "Months"),
  ]
  var prompt: String {
    switch category {
    case .medical:
      return
        "Compare medical aid for \(slots["adults"] ?? "") adults and \(slots["children"] ?? "") children"
        + (slots["childAges"].map { " aged " + $0 } ?? "")
    case .insurance:
      return "Compare \(slots["product"] ?? "") insurance for R\(slots["sumInsuredZar"] ?? "")"
    case .credit:
      return
        "Compare personal loans of R\(slots["principalZar"] ?? "") over \(slots["termMonths"] ?? "") months"
    }
  }
  var complete: Bool {
    switch category {
    case .medical: slots["adults"] != nil && slots["children"] != nil
    case .insurance: slots["product"] != nil && slots["sumInsuredZar"] != nil
    case .credit: slots["principalZar"] != nil && slots["termMonths"] != nil
    }
  }
  init(_ category: Category, _ inputs: Object) {
    self.category = category
    var values = [String: String]()
    for (key, _) in Self.fields {
      if let value = inputs.money(key) { values[key] = "\(value)" }
    }
    if let ages = inputs["childAges"] as? [Int], !ages.isEmpty {
      values["childAges"] = ages.map(String.init).joined(separator: ", ")
    }
    if let product = inputs["product"] as? String { values["product"] = product }
    slots = values
  }
}

struct Quote: Identifiable, Codable {
  let chat, turn, product, provider, name, terms: String
  let monthly: Decimal
  let shape: Shape
  let inputs: [String]
  let facts: [String: String]
  let version, effective, source: String
  var saved = Date.now
  var verified = false
  var yearly: Decimal?
  var id: String { turn + ":" + product }
  // Each scheme names its own brochure. A shared effective period and
  // identical pricing inputs make different schemes comparable.
  var group: String {
    ([shape.id, effective.isEmpty ? turn : effective] + inputs).joined(separator: "|")
  }
  var category: Category { shape.category }
  var body: Object {
    [
      "productId": product, "provider": provider, "name": name,
      "category": category.rawValue, "monthlyZar": monthly as NSDecimalNumber,
    ]
  }
  var provenance: String {
    let kind = category == .medical ? "Medical rate card" : "Indicative"
    return [kind, effective, version].filter { !$0.isEmpty }.joined(separator: " · ")
  }
  static let riskKeys = [
    "Excess", "Admission co-payment", "GP co-payment", "Specialist co-payment",
    "Initiation fee", "Monthly service fee", "Credit life per month", "Late joiner penalty",
  ]
  var conditions: String {
    terms.isEmpty ? "Conditions unavailable. Check with the provider." : terms
  }
  func riskLabel(_ key: String) -> String {
    product == "ackermans-phone" && key == "Excess" ? "First damage excess after day 90" : key
  }
  var catchText: String {
    let risks = Self.riskKeys.compactMap { key in facts[key].map { riskLabel(key) + " " + $0 } }
    return (risks + [conditions]).joined(separator: "\n")
  }
  func matches(_ row: Object) -> Bool {
    row.string("productId") == product && row.string("category") == category.rawValue
      && row.string("provider") == provider && row.string("name") == name
      && row.money("monthlyZar") == monthly
  }

  init?(_ row: Object, category: Category, inputs: Object, chat: String, turn: String) {
    guard
      let value = row.money("monthlyPremiumZar") ?? row.money("monthlyTotalZar")
        ?? row.money("monthlyZar"),
      value >= 0
    else { return nil }
    monthly = value
    self.chat = chat
    self.turn = turn
    product = (row["planId"] ?? row["offerId"] ?? row["productId"]) as? String ?? ""
    provider = (row["scheme"] ?? row["lender"] ?? row["provider"]) as? String ?? ""
    name = (row["plan"] ?? row["product"] ?? row["name"]) as? String ?? ""
    guard !product.isEmpty, !provider.isEmpty, !name.isEmpty else { return nil }
    terms = row.string("finePrintCatch")
    version = row.string("rateCardVersion")
    effective = row.string("effectiveFrom")
    source = row.string("sourceUrl")
    shape = Shape(category, inputs)
    self.inputs = [
      ("ageYears", "Age"), ("creditableCoverYears", "Years of cover"),
      ("gpVisitsPerYear", "GP visits"), ("specialistVisitsPerYear", "Specialist visits"),
      ("admissionsPerYear", "Admissions"),
    ].compactMap { key, label in
      inputs.money(key).map { "\(label) \($0)" }
    }
    var details = [String: String]()
    for (key, label) in [
      ("excessZar", "Excess"), ("admissionCopayZar", "Admission co-payment"),
      ("gpCopayZar", "GP co-payment"), ("specialistCopayZar", "Specialist co-payment"),
      ("initiationFeeZar", "Initiation fee"), ("monthlyServiceFeeZar", "Monthly service fee"),
      ("monthlyCreditLifeZar", "Credit life per month"),
      ("lateJoinerPenaltyZar", "Late joiner penalty"),
      ("totalCostZar", "Total cost of credit"), ("totalRepayableZar", "Total repayable"),
      ("annualShortfallZar", "Estimated annual shortfall"),
      ("annualTotalZar", "Plan year including care"),
      ("annualZar", "Annual cost"),
    ] {
      if let amount = row.money(key) { details[label] = rand(amount) }
    }
    for (key, label) in [
      ("dayToDayNote", "Day-to-day benefits"), ("waitingPeriodNote", "Waiting periods"),
      ("highlight", "Benefits"),
    ] {
      if let value = row[key] as? String { details[label] = value }
    }
    facts = details
    yearly = row.money("annualPremiumZar")
  }
}

struct Reply {
  var turn = ""
  var text = ""
  var quotes = [Quote]()
  var notices = [String]()
  var caveats = [String]()
  var totals = [String]()
  var finished = false
  var checked = false
  private var tools = [String: String]()
  private var cards = [String: Object]()
  private var ordered = [String]()
  private var builder = false

  mutating func ingest(_ line: String, chat: String) throws {
    guard line.hasPrefix("data:") else { return }
    let payload = line.dropFirst(5).trimmingCharacters(in: .whitespacesAndNewlines)
    guard payload != "[DONE]" else { return }
    guard let frame = try JSONSerialization.jsonObject(with: Data(payload.utf8)) as? Object else {
      throw URLError(.cannotParseResponse)
    }
    let call = frame.string("toolCallId")
    switch frame.string("type") {
    case "start": turn = frame.string("messageId")
    case "data-view-policy": builder = (frame["data"] as? Object)?["builderOnly"] as? Bool == true
    case "text-delta": text += frame.string("delta")
    case "tool-input-available": tools[call] = frame.string("toolName")
    case "tool-output-available":
      if let output = frame["output"] as? Object, let tool = tools[call] {
        read(tool, output, chat)
      }
    case "data-spec":
      if let data = frame["data"] as? Object, let patch = data["patch"] as? Object {
        apply(patch)
      }
    case "error", "abort", "tool-output-error": throw URLError(.badServerResponse)
    case "finish":
      guard !["error", "length", "content-filter"].contains(frame.string("finishReason")) else {
        throw URLError(.networkConnectionLost)
      }
      finished = true
      arrange()
    default: break
    }
  }

  private mutating func read(_ tool: String, _ output: Object, _ chat: String) {
    let input = output["inputs"] as? Object ?? [:]
    caveats += output["caveats"] as? [String] ?? []
    caveats += output["assumptions"] as? [String] ?? []
    let category: Category?
    switch tool {
    case "searchMedicalPlans", "planMedicalYear": category = .medical
    case "searchInsuranceQuotes": category = .insurance
    case "calculateCreditOptions": category = .credit
    case "planHousehold":
      category = nil
      for (key, label) in [
        ("monthlyTotalZar", "Household per month"), ("annualTotalZar", "Household per year"),
      ] {
        if let cost = output.money(key) { totals.append(label + " " + rand(cost)) }
      }
    default:
      notices.append(
        "This result needs the web desk. You can also ask here for medical aid, car cover or a personal loan."
      )
      return
    }
    let rows = (output["options"] ?? output["quotes"] ?? output["parts"]) as? [Object] ?? []
    for row in rows {
      guard let kind = category ?? Category(rawValue: row.string("category")) else { continue }
      var used = input
      if category == nil {
        switch kind {
        case .insurance: used = input["insurance"] as? Object ?? [:]
        case .credit: used = input["loan"] as? Object ?? [:]
        case .medical: break
        }
      }
      if let quote = Quote(row, category: kind, inputs: used, chat: chat, turn: turn) {
        quotes.append(quote)
      }
    }
    if rows.isEmpty {
      notices.append("No matching prices. Try changing the cover or comparison details.")
    }
  }

  private mutating func apply(_ patch: Object) {
    let path = patch.string("path").split(separator: "/").map(String.init)
    guard path.first == "elements", path.count >= 2 else { return }
    let id = path[1]
    if !ordered.contains(id) { ordered.append(id) }
    if path.count == 2 {
      cards[id] = patch["op"] as? String == "remove" ? nil : patch["value"] as? Object
    } else if path.count == 3 {
      cards[id, default: [:]][path[2]] = patch["value"]
    } else if path[2] == "props" {
      var props = cards[id]?["props"] as? Object ?? [:]
      props[path[3]] = patch["value"]
      cards[id, default: [:]]["props"] = props
    }
  }

  private mutating func arrange() {
    var ids = [String]()
    for key in ordered {
      guard let element = cards[key], let props = element["props"] as? Object else { continue }
      switch element.string("type") {
      case "IntakeCard":
        let labels = [
          "adults": "number of adults", "children": "number of children",
          "childAges": "ages of children",
          "dateOfBirth": "age in years", "loanAmount": "loan amount", "loanTerm": "term in months",
          "sumInsured": "cover amount", "insuranceProduct": "type of cover",
          "loanProduct": "type of loan",
          "creditProduct": "type of credit", "medicalPlanType": "type of medical plan",
        ]
        let fields = (props["fields"] as? [String] ?? []).compactMap { labels[$0] }
        notices.append(
          fields.isEmpty
            ? "Which comparison would you like to run?"
            : "Please add your " + fields.joined(separator: ", ") + ".")
      case "UnavailableCard":
        notices += ["title", "reason", "canStill", "nextStep"].map { props.string($0) }.filter {
          !$0.isEmpty
        }
      case "CaveatsCard": caveats += props["items"] as? [String] ?? []
      default:
        if !builder, let id = props["productId"] as? String {
          ids.append(id)
          if let actual = quotes.first(where: { $0.product == id }),
            let proposed = props.money("monthlyZar"), proposed != actual.monthly
          {
            notices.append(
              "Needs check · \(actual.name) showed \(rand(proposed)). The rate row shows \(rand(actual.monthly))."
            )
          }
        }
      }
    }
    if !ids.isEmpty {
      let order = ids
      quotes.sort {
        (order.firstIndex(of: $0.product) ?? Int.max)
          < (order.firstIndex(of: $1.product) ?? Int.max)
      }
    }
    var seen = Set<String>()
    quotes = quotes.filter { seen.insert($0.id).inserted }
    if quotes.isEmpty && notices.isEmpty && text.isEmpty {
      notices = ["No comparison was returned. Try adding the category and pricing details."]
    }
  }

  mutating func check(_ receipt: Object) {
    let rows = receipt["rows"] as? [Object] ?? []
    checked =
      receipt["ok"] as? Bool == true && finished && !turn.isEmpty
      && !notices.contains(where: { $0.hasPrefix("Needs check") })
    for i in quotes.indices {
      let q = quotes[i]
      let row = rows.first { q.matches($0) && $0.string("finePrintCatch") == q.terms }
      quotes[i].verified = checked && row != nil && !q.terms.isEmpty
      if let premium = row?.money("yearlyPremium") { quotes[i].yearly = premium }
    }
    if quotes.contains(where: { !$0.verified }) {
      checked = false
      for i in quotes.indices { quotes[i].verified = false }
    }
  }
}
