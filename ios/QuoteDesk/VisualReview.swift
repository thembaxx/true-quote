#if QD_VISUAL_REVIEW && targetEnvironment(simulator)
import SwiftUI

extension View {
  @ViewBuilder func reviewWidth() -> some View {
    if ProcessInfo.processInfo.environment["QD_NARROW"] == "1" {
      self.environment(\.horizontalSizeClass, .compact).frame(width: 375)
    } else {
      self
    }
  }
}

private func sampleFor(_ category: Category) throws -> Object {
  guard let url = Bundle.main.url(forResource: category.rawValue, withExtension: "json"),
    let sample = try JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? Object
  else { throw URLError(.cannotDecodeContentData) }
  return sample
}

// All URLSession requests in the review app terminate here, including decisions.
final class ReviewTransport: URLProtocol {
  private static let attempts = NSLock()
  private static var count = 0
  override class func canInit(with request: URLRequest) -> Bool { true }
  override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
  override func stopLoading() {}
  override func startLoading() {
    do {
      let sample = try sampleFor(.insurance)
      let screen = ProcessInfo.processInfo.environment["QD_SCREEN"]
      guard let url = request.url else { throw URLError(.badURL) }
      let data: Data
      switch url.path {
      case "/api/generate-ui", "/api/generate-ui/resume":
        let attempt = Self.attempts.withLock { Self.count += 1; return Self.count }
        if screen == "offline" && attempt == 1 { throw URLError(.notConnectedToInternet) }
        if screen == "interrupted" {
          if attempt == 1 {
            data = Data(sample.string("stream").components(separatedBy: "data: {\"type\":\"finish\"")[0].utf8)
            break
          }
          guard url.path.hasSuffix("/resume") else { throw URLError(.badURL) }
          if attempt == 2 { throw URLError(.notConnectedToInternet) }
        }
        data = Data(sample.string("stream").utf8)
      case "/api/generate-ui/verification":
        data = try JSONSerialization.data(withJSONObject: sample["receipt"] as Any)
      case "/api/decision":
        let payload: Any
        if let bytes = request.httpBody {
          payload = try JSONSerialization.jsonObject(with: bytes)
        } else if let stream = request.httpBodyStream {
          stream.open()
          defer { stream.close() }
          payload = try JSONSerialization.jsonObject(with: stream)
        } else { throw URLError(.badServerResponse) }
        guard let body = payload as? Object,
          var decision = sample["decision"] as? Object
        else { throw URLError(.badServerResponse) }
        if body.string("action") == "propose" {
          guard let quote = body["quote"] as? Object,
            let row = decision["quote"] as? Object, NSDictionary(dictionary: row).isEqual(to: quote),
            body.string("chatId") == sample.string("chatId"),
            body.string("turnId") == (decision["evidence"] as? Object)?.string("turnId")
          else { throw URLError(.badServerResponse) }
          decision["at"] = Date.now.timeIntervalSince1970 * 1000
          data = try JSONSerialization.data(withJSONObject: decision)
        } else {
          guard body.string("action") == "confirm", body["consent"] as? Bool == true,
            body["callbackRequested"] as? Bool == false,
            body.string("decisionId") == decision.string("decisionId")
          else { throw URLError(.badServerResponse) }
          data = try JSONSerialization.data(withJSONObject: sample["confirmed"] as Any)
        }
      default: throw URLError(.unsupportedURL)
      }
      let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: nil, headerFields: nil)!
      client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
      client?.urlProtocol(self, didLoad: data)
      client?.urlProtocolDidFinishLoading(self)
    } catch {
      client?.urlProtocol(self, didFailWithError: error)
    }
  }
}

// Only the visual review build receives the exported handler responses.
// Replay through the same parser and evidence checks as a live comparison.
extension Desk {
  func prepareCapture(_ screen: String) throws {
    guard screen != "home" else { return }
    let category: Category
    switch screen {
    case "medical", "annual", "shelf", "terms": category = .medical
    case "insurance", "source", "expired", "unverified", "offline", "interrupted", "lock":
      category = .insurance
    case "credit": category = .credit
    default: throw URLError(.badURL)
    }
    let sample = try sampleFor(category)
    archive = Archive()
    if screen == "offline" || screen == "interrupted" {
      homeDraft = sample.string("prompt")
      return
    }
    guard let receipt = sample["receipt"] as? Object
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
    if screen == "unverified" { reply.check([:]) }
    let turn = Turn(prompt: sample.string("prompt"), reply: reply)
    threads[chat] = Thread(id: chat, turns: [turn])
    order = [chat]
    current = chat
    if screen != "unverified" && screen != "lock" { archive.shelf = pair }
    switch screen {
    case "expired":
      archive.proposals = [Proposal(id: UUID().uuidString, quote: first, expiry: .now.addingTimeInterval(-60))]
      open(first)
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
