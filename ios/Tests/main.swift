import Foundation

precondition(rand(5000) == "R5\u{202F}000")
precondition(rand(Decimal(string: "3388.9")!) == "R3\u{202F}388.90")

for category in Category.allCases {
  let file = URL(fileURLWithPath: CommandLine.arguments[1]).appendingPathComponent(
    category.rawValue + ".json")
  let sample = try JSONSerialization.jsonObject(with: Data(contentsOf: file)) as! Object
  let receipt = sample["receipt"] as! Object
  var reply = Reply()
  let lines = sample.string("stream").split(whereSeparator: \.isNewline)
  for line in lines {
    try reply.ingest(String(line), chat: sample.string("chatId"))
  }
  precondition(reply.finished && !reply.quotes.isEmpty)
  precondition(reply.quotes.allSatisfy { !$0.verified && $0.category == category })
  reply.check(receipt)
  precondition(reply.checked && reply.quotes.allSatisfy(\.verified))
  let q = reply.quotes[0]
  precondition(q.shape.complete)
  precondition(q.source.hasPrefix("https://"))
  if q.product == "ackermans-phone" {
    precondition(q.catchText.contains("First damage excess after day 90"))
  }
  precondition(Set(reply.quotes.map(\.group)).count == 1)
  precondition(q.matches(q.body))
  let encoded = try JSONEncoder().encode(q)
  let restored = try JSONDecoder().decode(Quote.self, from: encoded)
  precondition(restored.id == q.id && restored.matches(q.body))
  if category == .medical { precondition(q.yearly == q.monthly * 12) }
  var rows = receipt["rows"] as! [Object]
  rows[0]["monthlyZar"] = -1
  reply.check(["ok": true, "rows": rows])
  precondition(!reply.checked && !reply.quotes.contains(where: \.verified))
  print(category.rawValue, reply.quotes.count, "rows passed")
}
var incomplete = Reply()
try incomplete.ingest(#"data: {"type":"start","messageId":"interrupted"}"#, chat: "chat")
incomplete.check(["ok": true])
precondition(!incomplete.checked)
try incomplete.ingest(
  #"data: {"type":"data-spec","data":{"type":"patch","patch":{"op":"add","path":"/elements/gate","value":{"type":"IntakeCard","props":{"fields":["adults","monthlyIncome"]}}}}}"#,
  chat: "chat")
try incomplete.ingest(#"data: {"type":"finish"}"#, chat: "chat")
precondition(incomplete.notices == ["Please add your number of adults."])
print("Interruption and intake passed")
