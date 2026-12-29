#if QD_VISUAL_REVIEW && targetEnvironment(simulator)
import Foundation

// Only the visual review build receives the exported handler responses.
// Replay through the same parser and evidence checks as a live comparison.
extension Desk {
  func prepareCapture(_ screen: String) throws {
    guard screen != "home" else { return }
    let category: Category
    switch screen {
    case "medical", "annual", "shelf", "terms": category = .medical
    case "insurance", "source": category = .insurance
    case "credit": category = .credit
    default: throw URLError(.badURL)
    }
    guard let url = Bundle.main.url(forResource: category.rawValue, withExtension: "json"),
      let sample = try JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? Object,
      let receipt = sample["receipt"] as? Object
    else { throw URLError(.cannotDecodeContentData) }
    let chat = sample.string("chatId")
    var reply = Reply()
    for line in sample.string("stream").split(whereSeparator: \.isNewline) {
      try reply.ingest(String(line), chat: chat)
    }
    reply.check(receipt)
    guard reply.checked, let first = reply.quotes.first,
      reply.quotes.allSatisfy({ $0.verified && $0.category == category }),
      !sample.string("prompt").isEmpty
    else { throw URLError(.cannotParseResponse) }
    let pair = Array(reply.quotes.prefix(2))
    let turn = Turn(prompt: sample.string("prompt"), reply: reply)
    threads[chat] = Thread(id: chat, turns: [turn])
    order = [chat]
    current = chat
    archive.shelf = pair
    switch screen {
    case "annual":
      guard first.yearly != nil else { throw URLError(.cannotParseResponse) }
      show(.annual(first))
    case "shelf": show(.shelf)
    case "source": show(.source(first))
    case "terms":
      guard pair.count == 2, pair[0].group == pair[1].group else {
        throw URLError(.cannotParseResponse)
      }
      show(.diff(pair))
    default: break
    }
  }
}
#endif
