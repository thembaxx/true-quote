# QuoteDesk for iPhone and iPad

Open `QuoteDesk.xcodeproj` in Xcode 26 or newer. Choose the QuoteDesk app scheme and an iOS 26 or iPadOS 26 simulator. For a physical device, select your development team and an available bundle ID. The app uses Apple frameworks only.

## Backend

The target's `QUOTEDESK_SERVER` setting defaults to `https://true-quote-ten.vercel.app`. Use an origin without `/api`. Deploy the verification route with the same backend as the existing handlers, or run the repository locally with `pnpm dev` and use `http://localhost:3000` on a simulator on that Mac. A physical device needs a reachable host. Keep production traffic on HTTPS.

The server needs a writable journal shared across generation, verification and decisions. A missing journal or an older deployment leaves results visible under **Needs check**. The native client never substitutes live inputs as proof of a recorded turn.

| Request                              | Purpose                                                                                                      |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| POST `/api/generate-ui`              | AI SDK event stream with a random chat ID and recent user turns                                              |
| GET `/api/generate-ui/resume?id=…`   | Replay in progress from the beginning into the original turn. A completed stream can return 204.             |
| POST `/api/generate-ui/verification` | Read the recorded verification result by chat and turn IDs, then compare identity, terms and amount locally. |
| POST `/api/decision`                 | Propose against a turn and confirm the same decision UUID after consent.                                     |
| GET and POST `/api/speech`           | Discover configured providers and request consented audio.                                                   |

This client renders medical aid, medical plan years, insurance, personal loans and household totals. Other specialist tools direct the user to the web desk. PDFs are generated on device from proposal evidence. Confirmation means the QuoteDesk server returned a reference. The app has no separate insurer or lender integration.

Prompts and completed threads stay in memory. Protected local storage holds saved shapes, the shortlist, proposals and a pending replay ID. Local reminders are opt-in. A comparison-ready alert requires replay to finish while the client is running. There is no remote push service.

## Checks

From the repository root on macOS, run the handler test against its temporary database and pass its actual streams to the Swift checks.

```sh
samples=$(mktemp -d)
QD_TEST_EXPORT="$samples" pnpm exec vitest run tests/unit/native-verification.test.ts
swiftc ios/QuoteDesk/Comparison.swift ios/Tests/main.swift -o "$samples/check"
"$samples/check" "$samples"
xcodebuild -project ios/QuoteDesk.xcodeproj -scheme QuoteDesk -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
```

The Native visual review workflow runs these handler and Swift checks and captures the desk, three populated comparisons, shelf, terms, annual cost and rate source on iPhone and iPad in both appearances. Inspect the two `native-screens-*` artifacts for layout and contrast. The workflow checks receipt verification before capture and leaves visual judgment to the reviewer.

The same workflow runs the ComparisonTests XCUITest scheme. Select `interactionsOnly` on a manual run to omit the screenshot matrix. The `interactions-*` artifacts include the test screenshots. Each launch uses a separate archive. Only simulator builds compiled with `QD_VISUAL_REVIEW` can replay samples. Their network requests use a local URL protocol, including proposal and confirmation responses exported from the temporary handler database.

To reproduce the interaction jobs on a Mac with Xcode 26 and an iOS 26 simulator runtime, use the samples from the commands above. Run each job with its own temporary directory.

```sh
for family in iPhone iPad; do
  work=$(mktemp -d)
  mkdir "$work/samples"
  cp "$samples"/*.json "$work/samples/"
  RUNNER_TEMP="$work" bash ios/Tests/interactions.sh "$family" || exit 1
done
```

The phone tests use large text, increased contrast, a reduced-motion override and XCTest accessibility checks for traits and descriptions. The tablet tests rotate the simulator and constrain the app and inspector to a compact 375-point width. Check spoken VoiceOver output and system window resizing separately.

Use a local test server for decisions. Check compact and regular widths, increasing text size, both appearances, VoiceOver and dictation permission denial. Interrupt a stream, return to the foreground and inspect the replay. Check expired proposals, consent reset and private app-switcher snapshots. See [the design guide](../design/ios/design.md) for the release checks.
