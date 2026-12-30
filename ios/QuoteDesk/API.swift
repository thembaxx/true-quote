import Foundation

@MainActor
enum API {
  static let base = URL(
    string: Bundle.main.object(forInfoDictionaryKey: "QuoteDeskServer") as? String
      ?? "https://true-quote-ten.vercel.app")!
  static let session: URLSession = {
    let config = URLSessionConfiguration.ephemeral
    #if QD_VISUAL_REVIEW && targetEnvironment(simulator)
    config.protocolClasses = [ReviewTransport.self]
    #endif
    return URLSession(configuration: config)
  }()

  struct Problem: LocalizedError {
    let status: Int
    let message: String
    var errorDescription: String? { message }
  }
  static func request(_ path: String, _ body: Object? = nil) throws -> URLRequest {
    var request = URLRequest(url: base.appendingPathComponent("api/" + path), timeoutInterval: 100)
    if let body {
      request.httpMethod = "POST"
      request.setValue("application/json", forHTTPHeaderField: "Content-Type")
      request.httpBody = try JSONSerialization.data(withJSONObject: body)
    }
    return request
  }
  static func data(_ path: String, _ body: Object? = nil) async throws -> Data {
    let (bytes, response) = try await session.data(for: request(path, body))
    guard let http = response as? HTTPURLResponse, http.statusCode == 200 else {
      let error = try? JSONSerialization.jsonObject(with: bytes) as? Object
      throw Problem(
        status: (response as? HTTPURLResponse)?.statusCode ?? 0,
        message: error?["error"] as? String ?? "QuoteDesk is unavailable. Try again shortly.")
    }
    return bytes
  }
  static func json(_ path: String, _ body: Object? = nil) async throws -> Object {
    let content = try await data(path, body)
    guard let result = try JSONSerialization.jsonObject(with: content) as? Object else {
      throw URLError(.cannotParseResponse)
    }
    return result
  }
  static func verify(chat: String, turn: String) async throws -> Object {
    for attempt in 0...3 {
      do {
        return try await json("generate-ui/verification", ["chatId": chat, "turnId": turn])
      } catch let error as Problem where error.status == 404 && attempt < 3 {
        try await Task.sleep(for: .milliseconds(500))
      }
    }
    throw URLError(.resourceUnavailable)
  }
  static func stream(chat: String, history: [String], resume: Bool, update: (Reply) -> Void)
    async throws -> Reply
  {
    var req: URLRequest
    if resume {
      req = try request("generate-ui/resume")
      req.url?.append(queryItems: [URLQueryItem(name: "id", value: chat)])
    } else {
      let messages: [Object] = history.suffix(16).map {
        ["role": "user", "parts": [["type": "text", "text": $0]]]
      }
      req = try request("generate-ui", ["id": chat, "messages": messages])
    }
    req.setValue("text/event-stream", forHTTPHeaderField: "Accept")
    let (bytes, response) = try await session.bytes(for: req)
    let status = (response as? HTTPURLResponse)?.statusCode ?? 0
    guard status == 200 else {
      throw Problem(
        status: status,
        message: status == 204
          ? "Replay is unavailable. Run the comparison again."
          : status == 429
            ? "Too many requests. Wait a moment and retry."
            : "Comparison unavailable. Check the details and retry.")
    }
    var reply = Reply()
    for try await line in bytes.lines {
      try Task.checkCancellation()
      try reply.ingest(line, chat: chat)
      if !line.isEmpty && (!reply.text.isEmpty || !reply.quotes.isEmpty || reply.finished) {
        update(reply)
      }
    }
    guard reply.finished else { throw URLError(.networkConnectionLost) }
    return reply
  }
}
