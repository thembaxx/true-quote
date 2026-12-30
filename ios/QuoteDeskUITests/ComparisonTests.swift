import XCTest

@MainActor
final class ComparisonTests: XCTestCase {
  let app = XCUIApplication()
  let device = XCUIDevice.shared
  let product = "ackermans-phone"

  private func launch(
    _ screen: String, narrow: Bool = false, accessible: Bool = false, reduced: Bool = false
  ) {
    continueAfterFailure = false
    device.orientation = .portrait
    app.launchEnvironment = [
      "QD_REDUCE_MOTION": reduced ? "1" : "0",
      "QD_SCREEN": screen, "QD_RUN": UUID().uuidString, "QD_NARROW": narrow ? "1" : "0",
    ]
    app.launchArguments = accessible
      ? ["-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityXL"] : []
    app.launch()
  }

  @discardableResult
  private func ready(_ element: XCUIElement) throws -> XCUIElement {
    guard element.waitForExistence(timeout: 45) else {
      throw NSError(domain: "Missing \(element) in \(app.debugDescription)", code: 1)
    }
    return element
  }

  private func tap(_ element: XCUIElement, aboveComposer: Bool = false) throws {
    try ready(element)
    if aboveComposer && element.frame.maxY > app.textFields["Comparison details"].frame.minY - 16 {
      app.swipeUp()
    }
    for _ in 0..<8 {
      if element.isHittable { break }
      app.swipeUp()
    }
    element.tap()
  }

  private func capture(_ name: String) {
    let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    attachment.name = name
    attachment.lifetime = .keepAlways
    add(attachment)
  }

  func testAnnualPremiumWithReducedMotion() throws {
    launch("lock", reduced: true)
    try tap(app.buttons["Annual"])
    let price = try ready(app.staticTexts["price-" + product])
    capture("Annual selection")
    XCTAssertEqual(price.label, "R1\u{202F}716 / year in premiums")
  }

  func testSaveQuote() throws {
    launch("lock")
    try tap(app.buttons["save-" + product], aboveComposer: true)
    try tap(app.buttons["Compare shelf"])
    XCTAssertTrue(app.buttons["Remove"].waitForExistence(timeout: 30))
    XCTAssertTrue(app.staticTexts["Ackermans · Cellphone insurance"].exists)
  }

  func testCompareTerms() throws {
    launch("shelf")
    try tap(app.buttons["Compare terms"])
    XCTAssertTrue(app.staticTexts["The catch · Differs"].waitForExistence(timeout: 30))
    XCTAssertTrue(app.staticTexts["Bonitas · BonStart Plus"].exists)
    XCTAssertTrue(app.staticTexts["Bestmed · Beat1"].exists)
  }

  func testConsentRequired() throws {
    launch("lock")
    try tap(app.buttons["decision-" + product], aboveComposer: true)
    try tap(app.buttons["propose"])
    let confirm = try ready(app.buttons["confirm"])
    XCTAssertFalse(confirm.isEnabled)
    XCTAssertEqual(app.switches["consent"].value as? String, "0")
  }

  func testConfirmWithExplicitConsent() throws {
    launch("lock")
    try tap(app.buttons["decision-" + product], aboveComposer: true)
    try tap(app.buttons["propose"])
    let toggle = try ready(app.switches["consent"])
    if !toggle.isHittable { app.swipeUp() }
    toggle.coordinate(withNormalizedOffset: CGVector(dx: 0.92, dy: 0.5)).tap()
    try tap(app.buttons["confirm"])
    XCTAssertTrue(app.staticTexts["Policy reference"].waitForExistence(timeout: 30))
  }

  func testExpiredProposalRequiresFreshConsent() throws {
    launch("expired")
    try tap(app.buttons["Lock again"])
    let confirm = try ready(app.buttons["confirm"])
    XCTAssertFalse(confirm.isEnabled)
    XCTAssertEqual(app.switches["consent"].value as? String, "0")
  }

  func testFailedVerification() throws {
    launch("unverified")
    let button = try ready(app.buttons["decision-" + product])
    XCTAssertFalse(button.isEnabled)
    XCTAssertTrue(app.buttons["Re-price"].exists)
    XCTAssertFalse(app.buttons["Annual"].exists)
  }

  func testOfflineRetry() throws {
    launch("offline")
    try tap(app.buttons["Send"])
    try tap(app.buttons["Retry"])
    XCTAssertTrue(app.staticTexts["Verified"].waitForExistence(timeout: 30))
    XCTAssertFalse(app.buttons["Retry"].exists)
  }

  func testInterruptedReplaySurvivesOfflineForeground() throws {
    launch("interrupted")
    try tap(app.buttons["Send"])
    try ready(app.buttons["Retry"])
    device.press(.home)
    app.activate()
    try ready(app.staticTexts.matching(NSPredicate(format: "label CONTAINS[c] 'offline'")).firstMatch)
    device.press(.home)
    app.activate()
    XCTAssertTrue(app.staticTexts["Verified"].waitForExistence(timeout: 30))
    XCTAssertEqual(app.staticTexts.matching(identifier: "price-" + product).count, 1)
  }

  func testAccessibility() throws {
    launch("lock", accessible: true)
    try ready(app.staticTexts["price-" + product])
    capture("Large type")
    XCTAssertLessThanOrEqual(app.windows.firstMatch.frame.width, 375)
    try app.performAccessibilityAudit(for: [.trait, .sufficientElementDescription])
    XCTAssertTrue(app.buttons["Send"].exists)
    XCTAssertTrue(app.buttons["Voice settings"].exists)
  }

  func testLandscape() throws {
    launch("terms")
    try ready(app.staticTexts["The catch · Differs"])
    device.orientation = .landscapeLeft
    defer { device.orientation = .portrait }
    let window = app.windows.firstMatch
    let landscape = NSPredicate { _, _ in window.frame.width > window.frame.height }
    let rotated = XCTNSPredicateExpectation(predicate: landscape, object: window)
    let result = XCTWaiter.wait(for: [rotated], timeout: 40)
    capture("Landscape terms")
    XCTAssertEqual(result, .completed)
    XCTAssertTrue(app.staticTexts["The catch · Differs"].isHittable)
  }

  func testNarrowWindow() throws {
    launch("medical", narrow: true)
    try tap(app.buttons["Compare shelf"])
    try tap(app.buttons["Compare terms"])
    let title = try ready(app.staticTexts["The catch · Differs"])
    capture("Compact terms")
    XCTAssertEqual(app.scrollViews["terms"].frame.width, 375, accuracy: 1)
    XCTAssertTrue(title.isHittable)
    XCTAssertTrue(app.buttons["Close"].exists)
  }
}
