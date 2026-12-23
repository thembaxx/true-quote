import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { openReady } from "./open-ready";

// No agent steps here: exact locators and assertions only, so the suite needs no model
// key and gives the same result on every run.

test("the desk renders its empty state", async ({ page }) => {
  await page.goto("/");

  // First visit lands on the hero; the setup is opt-in, never auto-opened.
  await expect(page.getByRole("heading", { name: "What would you like to compare?" })).toHaveCount(
    0,
  );
  // A tap before the launch splash lifts is swallowed by hydration; wait
  // until the desk is interactive, then click once.
  await openReady(page);
  await page.getByRole("button", { name: "Open settings and history" }).click();
  await page.getByRole("button", { name: "Set comparison defaults" }).click();
  await expect(
    page.getByRole("heading", { name: "What would you like to compare?" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Close setup" }).click();

  await expect(page.getByRole("heading", { name: "What are you comparing?" })).toBeVisible();
  await expect(page.getByLabel("What are you comparing?")).toBeVisible();
  await expect(page.getByRole("group", { name: "Example comparisons" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Send and compare" })).toBeDisabled();
});

test("dark mode keeps the prompt list on the page surface", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("truequote.theme", "dark"));
  await page.goto("/");
  await openReady(page);
  const prompts = page.getByRole("group", { name: "Example comparisons" }).getByRole("button");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(prompts).toHaveCount(4);
  await expect(prompts.first()).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
});

// Seeds a finished turn so the desk renders its docked follow-up composer.
async function seedTranscript(page: import("@playwright/test").Page) {
  const fixture = JSON.parse(readFileSync("tests/fixtures/medical-transcript.json", "utf8")) as {
    chatId: string;
    messages: unknown;
  };
  await page.goto("/");
  await page.evaluate((seedJson: string) => {
    const seed = JSON.parse(seedJson) as { chatId: string; messages: unknown };
    sessionStorage.setItem("truequote.chat", seed.chatId);
    sessionStorage.setItem(`truequote.messages.${seed.chatId}`, JSON.stringify(seed.messages));
    return null;
  }, JSON.stringify(fixture));
  await page.goto("/");
  await openReady(page);
}

// Opt in explicitly because each preview uses real ElevenLabs credits.
if (process.env.TEST_LIVE_ELEVENLABS === "1") {
  test.describe("Live ElevenLabs previews", () => {
    for (const [name, voice] of [
      ["Sarah", "EXAVITQu4vr4xnSDxMaL"],
      ["George", "JBFqnCBsd6RMkjVDRZzb"],
      ["Alice", "Xb7hH8MSUJpSbSDYk0k2"],
    ] as const) {
      test(name + " plays through the speech route", async ({ page }, testInfo) => {
        await seedTranscript(page);
        await page.getByRole("button", { name: "Voice settings" }).click();
        const settings = page.getByRole("dialog", { name: "Voice settings" });
        await settings.getByRole("button", { name: "Voice provider" }).click();
        await settings.getByRole("option", { name: "ElevenLabs" }).click();
        // Leave the default untouched for Sarah.
        if (name !== "Sarah") {
          await settings.getByRole("button", { name: "Playback voice" }).click();
          await settings.getByRole("option", { name }).click();
        }
        await settings.getByLabel(/I agree to send/).check();
        const response = page.waitForResponse(
          (r) => r.url().endsWith("/api/speech") && r.request().method() === "POST",
        );
        await settings.getByRole("button", { name: "Preview voice" }).click();
        const result = await response;
        const bytes = await result.body();
        await settings
          .getByRole("button", { name: "Preview voice", exact: true })
          .waitFor({ timeout: 20000 });
        await testInfo.attach(name + ".mp3", { body: bytes, contentType: "audio/mpeg" });

        expect(result.status()).toBe(200);
        expect(result.request().postDataJSON()).toMatchObject({
          provider: "elevenlabs",
          voice,
          consent: true,
          text: "Welcome to QuoteDesk. Check the fees and exclusions before comparing monthly payments.",
        });
        expect(result.headers()["content-type"]).toBe("audio/mpeg");
        expect(bytes.length).toBeGreaterThan(1000);
        await expect(settings.getByRole("button", { name: "Playback voice" })).toContainText(name);
        await expect(settings.getByRole("status")).toHaveCount(0);
      });
    }
  });
}

test("a finished comparison can be paused and stopped on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await seedTranscript(page);
  const read = page.getByRole("button", { name: "Read aloud on device" });
  await read.waitFor();
  await page.evaluate(() => {
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        getVoices: () => [
          { lang: "en-ZA", localService: true, voiceURI: "local-za", name: "Test voice" },
        ],
        speak() {},
        pause() {},
        resume() {},
        cancel() {},
      },
    });
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      configurable: true,
      value: class {},
    });
  });
  await page.getByRole("button", { name: "Voice settings" }).click();
  await page.getByRole("button", { name: "Preview voice" }).click();
  await page.getByRole("button", { name: "Stop preview" }).click();
  await page.getByRole("button", { name: "Save settings" }).click();
  await read.click();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await page.getByRole("button", { name: "Stop reading" }).click();

  await expect(read).toBeVisible();
  await expect(page.getByRole("button", { name: "Stop reading" })).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBe(0);
});

// Seeds a turn whose intake card asks only for child ages, so the card must
// seed its inputs from the counts the prompt stated instead of re-asking.
async function seedIntakeTranscript(page: import("@playwright/test").Page) {
  const fixture = JSON.parse(readFileSync("tests/fixtures/intake-transcript.json", "utf8")) as {
    chatId: string;
    messages: unknown;
  };
  await page.goto("/");
  await page.evaluate((seedJson: string) => {
    const seed = JSON.parse(seedJson) as { chatId: string; messages: unknown };
    sessionStorage.setItem("truequote.chat", seed.chatId);
    sessionStorage.setItem(`truequote.messages.${seed.chatId}`, JSON.stringify(seed.messages));
    return null;
  }, JSON.stringify(fixture));
  await page.goto("/");
  await openReady(page);
}

// Seeds device saved-check state (repeat counts and kept checks) over a
// seeded transcript, so the offer and the composer menu render from stored
// shapes with no model in the loop.
async function seedSavedChecks(page: import("@playwright/test").Page, state: unknown) {
  await page.evaluate((seedJson: string) => {
    localStorage.setItem("truequote.checks", seedJson);
    return null;
  }, JSON.stringify(state));
  await page.goto("/");
  await openReady(page);
}

// Clicks a button inside a phone-deck card. The deck scales cards with
// scroll (MobileDeckCard depth) and snaps horizontally, so in Firefox the
// button's box keeps moving while Playwright's own scroll-into-view and the
// snap settle fight each other — the click retries until it times out or
// lands mid-transform and misses. An instant scroll into the centre, then a
// poll until the box holds still across two samples, clicks from rest. Under
// full-suite parallel load the snap churn can outlast the poll in Firefox
// (and Playwright's own click gate then never clears); the last resort is a
// page-context click, which bypasses the actionability gates — the
// assertions after it verify the handler wiring, which is what these tests
// are about.
async function clickSettledCardButton(button: import("@playwright/test").Locator) {
  await button.evaluate((el) => el.scrollIntoView({ behavior: "instant", block: "center" }));
  let lastBox: string | null = null;
  try {
    await expect
      .poll(
        async () => {
          const box = await button.boundingBox();
          const current = box ? JSON.stringify(box) : null;
          const stable = current !== null && current === lastBox;
          lastBox = current;
          return stable;
        },
        { timeout: 5_000 },
      )
      .toBe(true);
    await button.click();
  } catch {
    await button.evaluate((el) => (el as HTMLElement).click());
  }
}

test("an ages-only intake card seeds its inputs from the counts the prompt stated", async ({
  page,
}) => {
  await seedIntakeTranscript(page);

  const firstAge = page.getByLabel("Child 1 age", { exact: true });
  await expect(firstAge).toBeVisible();
  await expect(page.getByLabel("Child 2 age", { exact: true })).toBeVisible();
  await expect(page.getByText("How many adults are on the policy?")).toHaveCount(0);

  await firstAge.pressSequentially("7");
  await page.getByLabel("Child 2 age", { exact: true }).pressSequentially("9");
  // Exact: the entry composer also has "Review a quote on this device".
  await page.getByRole("button", { name: "Review", exact: true }).click();

  // The stated counts ride along as already-given context at review.
  await expect(page.getByText("Already given")).toBeVisible();
  await expect(page.getByText(/^2 adults$/)).toBeVisible();
  await expect(page.getByText(/^2 children$/)).toBeVisible();
});

test("an example chip fills the composer instead of sending", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("group", { name: "Example comparisons" })).toBeVisible();

  await page.getByRole("button", { name: "Compare medical aid for my family" }).click();

  // The full worked prompt lands in the composer for editing; nothing is sent.
  await expect(page.getByLabel("What are you comparing?")).toHaveValue(
    "Compare medical aid for my family",
  );
  await expect(page.getByRole("button", { name: "Send and compare" })).toBeEnabled();
  await expect(page.getByRole("heading", { name: "What are you comparing?" })).toBeVisible();
});

test("example fill holds the full prompt in the composer while it types in", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("group", { name: "Example comparisons" })).toBeVisible();

  await page.getByRole("button", { name: "Compare medical aid for my family" }).click();

  // The typewriter is visual-only (an aria-hidden overlay): the field's
  // value is the complete prompt within a frame of the tap, never the
  // intermediate prefixes a screen reader would otherwise be fed.
  await expect
    .poll(async () => page.getByLabel("What are you comparing?").inputValue(), {
      timeout: 400,
    })
    .toBe("Compare medical aid for my family");
});

test("onboarding calibrates medical aid and runs the comparison", async ({ page }) => {
  // The longest flow in the suite (full onboarding + a comparison run):
  // on shared CI runners the default 60s budget is not enough headroom.
  test.setTimeout(120_000);
  await page.goto("/");
  await openReady(page);

  // Open the opt-in setup, then wait for the dialog itself before clicking
  // its tile: racing hydration resolves /Medical aid/ to the entry example
  // card behind the dialog, whose subtree then intercepts every click
  // retry until timeout.
  await page.getByRole("button", { name: "Open settings and history" }).click();
  await page.getByRole("button", { name: "Set comparison defaults" }).click();
  await expect(
    page.getByRole("heading", { name: "What would you like to compare?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Medical aid/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByRole("heading", { name: "Which catch matters most to you?" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Network hospital restrictions" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Check your details" })).toBeVisible();
  await expect(page.getByText(/Optional, kept on this device/)).toBeVisible();

  await page.getByRole("button", { name: "Increase adults" }).click();
  await page.getByRole("button", { name: "Zero hospital co-payment" }).click();
  await page.getByRole("button", { name: "Show side-by-side quotes" }).click();

  // Finishing runs the comparison straight away (no celebratory pause):
  // the built prompt is the
  // sent turn, and the calibration rides in the URL for a shared setup.
  await expect(page).toHaveURL(/category=medical&adults=3&children=2/);
  await expect(
    page
      .getByRole("region", { name: "Comparison results" })
      .getByText(/Compare medical aid for 3 adults and 2 children/),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Comparison results" }).getByText(/zero hospital co-payment/),
  ).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Comparison results" })
      .getByText(/network hospital restrictions/),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "What would you like to compare?" })).toHaveCount(
    0,
  );

  // Done on this device: a reload without the URL snapshot keeps it closed.
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "What would you like to compare?" })).toHaveCount(
    0,
  );
});

test("settings replays onboarding and an abort keeps the saved calibration", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.setItem(
      "truequote.onboarding",
      JSON.stringify({
        done: true,
        calibration: {
          category: "car",
          adults: 2,
          children: 2,
          priority: "lowest-premium",
          valueZar: 400000,
          amountZar: 50000,
          termMonths: 36,
          cardIntent: "limit",
          limitZar: 20000,
          balanceZar: 5000,
          paymentZar: 1000,
          catches: ["excess"],
        },
      }),
    );
    return null;
  });
  await page.goto("/");

  // The dev overlay badge parks over the header corner; production has none.
  await page.evaluate(() =>
    document.querySelectorAll("nextjs-portal").forEach((el) => el.remove()),
  );
  await page.getByRole("button", { name: "Open settings and history" }).click();
  await expect(page.getByRole("heading", { name: "Getting started" })).toBeVisible();
  await page.getByRole("button", { name: /Set comparison defaults/ }).click();

  // Pre-filled from the saved calibration: car is already chosen.
  await expect(
    page.getByRole("heading", { name: "What would you like to compare?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByRole("heading", { name: "Which catch matters most to you?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("button", { name: /R400\s000/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // Closing mid-replay leaves the stored calibration untouched (the session
  // draft keeps the edits for the next open in this tab).
  await page.getByRole("button", { name: "Close setup" }).click();
  await expect(page.getByRole("heading", { name: "Check your details" })).toHaveCount(0);
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("truequote.onboarding") ?? "{}"),
  );
  expect(stored.done).toBe(true);
  expect(stored.calibration.valueZar).toBe(400000);
});

test("typing an intent enables sending", async ({ page }) => {
  await page.goto("/");

  // Keystrokes that land before the launch splash lifts are swallowed when
  // the composer hydrates (the same slow-engine window as the tap above);
  // a person cannot tap through the splash, but scripted focus can. Wait
  // for the mount signal IntentBar emits from its restore effect and for
  // the splash (rendered until the chat id mints) to be gone, then type.
  await page.waitForFunction(
    () =>
      performance.getEntriesByName("quotedesk.editable").length > 0 &&
      !document.querySelector(".launch-mark"),
  );

  // Real keystrokes, not fill(): Playwright's fill() does not set a value
  // React's controlled textarea accepts in WebKit (verified live), while
  // typing works in every engine.
  await page
    .getByLabel("What are you comparing?")
    .pressSequentially("Compare medical aid for my family.");

  await expect(page.getByRole("button", { name: "Send and compare" })).toBeEnabled();
});

test("help answers are readable in place", async ({ page }) => {
  await page.goto("/help");

  await expect(page.getByRole("heading", { name: "Where do the prices come from?" })).toBeVisible();
  await expect(page.getByText(/Every rand on a card matches a line/)).toBeVisible();
});

test("privacy contents links jump to their sections", async ({ page }) => {
  await page.goto("/privacy");

  await page.getByRole("link", { name: /Your rights/ }).click();
  await expect(page).toHaveURL(/#your-rights$/);
  await expect(page.getByRole("heading", { name: "Your rights" })).toBeVisible();
});

test("the desk renders at phone width", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  // A phone visitor lands on the hero; the setup opens only on tap.
  await expect(page.getByRole("heading", { name: "What are you comparing?" })).toBeVisible();
  // The dev overlay badge parks over the header corner at phone widths.
  await page.evaluate(() =>
    document.querySelectorAll("nextjs-portal").forEach((el) => el.remove()),
  );
  // A tap before the launch splash lifts is swallowed by hydration; wait
  // until the desk is interactive, then click once.
  await openReady(page);
  await page.getByRole("button", { name: "Open settings and history" }).click();
  await page.getByRole("button", { name: "Set comparison defaults" }).click();
  await expect(
    page.getByRole("heading", { name: "What would you like to compare?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close setup" }).click();

  await expect(page.getByRole("heading", { name: "What are you comparing?" })).toBeVisible();
  await expect(page.getByLabel("What are you comparing?")).toBeVisible();
});

test("the docked follow-up field keeps focus while scrolling on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedTranscript(page);

  // The editable field must survive scrolling without losing native focus.
  const field = page.getByLabel("Ask a follow-up", { exact: true });
  await expect(field).toBeVisible();
  await expect(page.getByRole("button", { name: "Send and compare" })).toBeVisible();
  // Wait for the seeded reply before scrolling.
  await expect(page.getByRole("heading", { name: "Bonitas" })).toBeVisible();
  await page.evaluate(() => window.scrollTo({ top: 600, behavior: "instant" }));
  await expect(field).toHaveAttribute("placeholder", "Follow up…");
  await expect(page.getByRole("button", { name: "Send and compare" })).toBeVisible();

  // The dev server's overlay badge parks over the bottom corner at phone
  // widths and intercepts the tap point; production has no overlay.
  await page.evaluate(() =>
    document.querySelectorAll("nextjs-portal").forEach((el) => el.remove()),
  );
  await field.click();

  // The same node now holds focus, wears the expanded follow-up dress (not
  // the entry placeholder) and offers the send button.
  await expect(field).toBeFocused();
  await expect(field).toHaveAttribute("placeholder", "Follow up…");
  await expect(page.getByRole("button", { name: "Send and compare" })).toBeVisible();

  // Focus and the keyboard opening scroll the page on a phone. That scroll
  // must not collapse the bar back to the pill and drop the field.
  await page.evaluate(() => window.scrollTo({ top: 900, behavior: "instant" }));
  await page.waitForTimeout(400);
  await expect(field).toBeFocused();
  await expect(page.getByRole("button", { name: "Send and compare" })).toBeVisible();

  await field.pressSequentially("What if the excess is lower?");
  await expect(page.getByRole("button", { name: "Send and compare" })).toBeEnabled();
});

test("the what-if sheet fits the screen at phone width", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedTranscript(page);

  await page.getByRole("button", { name: "Composer options" }).click();
  await page.getByRole("button", { name: "Open adjust details controls" }).click();
  const dialog = page.getByRole("dialog", { name: "Adjust details" });
  await expect(dialog).toBeVisible();

  // Every control in the sheet sits inside the sheet's own box: the
  // implicit grid column used to size to the widest slider and push the
  // stepper + buttons past the right edge at phone width. Decorative
  // slider-track fills are transform-clipped by their track, so the
  // check measures interactive elements and the scroll box itself.
  const overflow = await dialog.evaluate((el) => {
    const box = el.getBoundingClientRect();
    let worst = 0;
    for (const node of el.querySelectorAll("button, input")) {
      const r = node.getBoundingClientRect();
      if (r.width > 0) worst = Math.max(worst, r.right - box.right);
    }
    const scroller = el.querySelector("[data-sheet-scroll]");
    if (scroller) worst = Math.max(worst, scroller.scrollWidth - scroller.clientWidth);
    return Math.round(worst);
  });
  expect(overflow).toBeLessThanOrEqual(1);
  await expect(page.getByRole("button", { name: "Increase adults" })).toBeVisible();
});

test("sections stack at phone width and caveats precede sources", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedTranscript(page);
  await page.getByRole("button", { name: "Compare all 5 options" }).click();

  // The comparison root wraps whole sections: on a phone those panels
  // stack full-width and scroll with the page. They must not become
  // side-by-side swipe items (a squashed sliver of the next section
  // peeking in at the edge), and "Worth knowing" reads as the receipt's
  // footnote below the matched-figures pill, not as a deck card.
  await expect(page.getByRole("button", { name: "Sources and checks" })).toBeVisible();
  const layout = await page.evaluate(() => {
    const root = document.querySelector(".result-grid");
    const pill = [...document.querySelectorAll("button")].find((b) =>
      b.textContent.includes("Sources and checks"),
    );
    const caveats = [...document.querySelectorAll('article[data-surface="card"]')].find((a) =>
      a.textContent.includes("Worth knowing"),
    );
    if (!root || !pill || !caveats) return null;
    const rootRect = root.getBoundingClientRect();
    return {
      rootDisplay: getComputedStyle(root).display,
      rootWidth: Math.round(rootRect.width),
      sourcesTop: Math.round(pill.getBoundingClientRect().top + window.scrollY),
      caveatsBottom: Math.round(caveats.getBoundingClientRect().bottom + window.scrollY),
      caveatsWidth: Math.round(caveats.getBoundingClientRect().width),
    };
  });
  expect(layout).not.toBeNull();
  expect(layout!.rootDisplay).toBe("grid");
  expect(layout!.rootWidth).toBeGreaterThan(300);
  expect(layout!.sourcesTop).toBeGreaterThanOrEqual(layout!.caveatsBottom);
  expect(layout!.caveatsWidth).toBeGreaterThan(300);
});

test("provider filters wrap at phone width", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedTranscript(page);
  await page.getByRole("button", { name: "Compare all 5 options" }).click();

  const row = page.getByRole("group", { name: "Filter by provider" });
  await expect(row).toBeVisible();
  const geometry = await row.evaluate((el) => {
    const pills = [...el.querySelectorAll("button")].map((b) => b.getBoundingClientRect().y);
    return {
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
      sameRow: Math.max(...pills) - Math.min(...pills) <= 2,
    };
  });
  expect(geometry.sameRow).toBe(false);
  expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.clientWidth);

  const last = row.getByRole("button", { name: /Discovery Health/ });
  await last.scrollIntoViewIfNeeded();
  await last.click();
  await expect(last).toHaveAttribute("aria-pressed", "true");
});

test("the phone comparison keeps all five cards in the tab order", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedTranscript(page);
  await page.getByRole("button", { name: "Compare all 5 options" }).click();

  await expect(page.locator("[data-deck-card]")).toHaveCount(5);
  const inertFlags = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("[data-deck-card]")].map((el) =>
        Boolean(el.closest("[inert]")),
      ),
    );
  expect(await inertFlags()).toEqual([false, false, false, false, false]);
  await expect(page.getByRole("button", { name: "Next option" })).toHaveCount(0);
});

test("the follow-up stays editable at compact phone width", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await seedTranscript(page);

  const field = page.getByLabel("Ask a follow-up", { exact: true });
  await expect(field).toBeVisible();
  await expect(field).toHaveAttribute("placeholder", "Follow up…");

  // Same dev-overlay badge as above: it covers the bottom corner here.
  await page.evaluate(() =>
    document.querySelectorAll("nextjs-portal").forEach((el) => el.remove()),
  );
  await field.click();

  await expect(field).toBeFocused();
  await expect(field).toHaveAttribute("placeholder", "Follow up…");
  await expect(page.getByRole("button", { name: "Send and compare" })).toBeVisible();
});

test("mobile result cards keep the catch and charges on the card, full details one tap away", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  // A captured finished turn (details + priced assistant reply) seeded into
  // tab storage, so the deck renders identically on every run with no model.
  // Playwright runs from the repo root; the spec is loaded as CommonJS, so
  // the fixture resolves from cwd rather than import.meta.
  const fixture = JSON.parse(readFileSync("tests/fixtures/medical-transcript.json", "utf8")) as {
    chatId: string;
    messages: unknown;
  };

  await page.goto("/");
  await page.evaluate((seedJson: string) => {
    const seed = JSON.parse(seedJson) as { chatId: string; messages: unknown };
    sessionStorage.setItem("truequote.chat", seed.chatId);
    sessionStorage.setItem(`truequote.messages.${seed.chatId}`, JSON.stringify(seed.messages));
    return null;
  }, JSON.stringify(fixture));
  await page.goto("/");
  await page.getByRole("button", { name: "Compare all 5 options" }).click();

  // One details surface: the phone footer offers View details directly —
  // no expand toggle to tap first, and no second "details" button after.
  await expect(
    page.getByRole("button", { name: "Show all details for Bonitas BonStart Plus" }),
  ).toHaveCount(0);
  const viewDetails = page.getByRole("button", {
    name: "View details for Bonitas BonStart Plus and shortlist",
  });
  await expect(viewDetails).toBeVisible();

  const displayOf = () =>
    page.evaluate(() => {
      const el = document.querySelector("[data-deck-card] [data-card-more]");
      return el ? getComputedStyle(el).display : "absent";
    });
  // Cover shares, provenance and the highlight stay off the phone card;
  // the sheet carries them (asserted below), the card does not.
  await expect(await displayOf()).toBe("none");

  // The desk rule: the catch and the structured charges lead the price at
  // every width. On a phone the catch shows whole sentences up to a budget
  // and cuts at a sentence boundary, never mid-sentence — the structured
  // charges stay visible before any tap, and the whole catch is one tap
  // away in the detail sheet.
  const catchVisibleWhole = await page.evaluate(() => {
    const card = document.querySelector("[data-deck-card]");
    // keepMoneyTogether swaps the space inside a grouped amount for a
    // non-breaking space; normalise before matching.
    return Boolean(card?.textContent?.replace(/\u00a0/g, " ").includes("non-network adds R13 230"));
  });
  await expect(catchVisibleWhole).toBe(true);
  // The phone cut lands on a sentence: the lead is the first two sentences
  // exactly, and the rest is hidden until the catch is read in full.
  const catchCut = await page.evaluate(() => {
    const btn = document.querySelector(
      'button[aria-label="See all conditions for Bonitas BonStart Plus"]',
    );
    const id = btn?.getAttribute("aria-controls") ?? "";
    const el = document.getElementById(id);
    if (!el) return { lead: "", restHidden: false };
    const clone = el.cloneNode(true) as HTMLElement;
    clone.querySelector("[data-catch-rest]")?.remove();
    const rest = el.querySelector("[data-catch-rest]");
    return {
      lead: (clone.textContent ?? "").replace(/\u00a0/g, " ").trim(),
      restHidden: rest ? getComputedStyle(rest).display === "none" : false,
    };
  });
  await expect(catchCut.lead).toBe(
    "Network GP visits unlimited (authorisation after 10th) at R80 per visit.",
  );
  await expect(catchCut.restHidden).toBe(true);
  const copayVisible = await page.evaluate(() => {
    const matches = [...document.querySelectorAll("[data-deck-card] dt")].filter(
      (el) => el.textContent?.trim() === "GP co-payment",
    );
    return matches.some((dt) => {
      const cs = getComputedStyle(dt);
      return cs.display !== "none" && cs.visibility !== "hidden" && dt.getClientRects().length > 0;
    });
  });
  await expect(copayVisible).toBe(true);

  await clickSettledCardButton(viewDetails);
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("button", { name: /Review offer/ })).toBeVisible();
  // The sheet carries the catch whole, the highlight, and the cover shares
  // the phone card withholds — Bonitas pays 89% of GP cover in the fixture.
  const sheetHasFullCatch = await page.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    return Boolean(dlg?.textContent?.includes("authorisation after 10th"));
  });
  await expect(sheetHasFullCatch).toBe(true);
  await expect(page.getByRole("dialog").getByText("GP cover")).toBeVisible();
  await expect(page.getByRole("dialog").getByText("89%")).toBeVisible();
  await expect(page.getByRole("dialog").getByText(/Strong in-hospital cover/)).toBeVisible();
});

test("the phone card catch expands in place to the whole catch", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await seedTranscript(page);
  await page.getByRole("button", { name: "Compare all 5 options" }).click();

  const readFull = page.getByRole("button", {
    name: "See all conditions for Bonitas BonStart Plus",
  });
  await expect(readFull).toBeVisible();
  await expect(readFull).toHaveAttribute("aria-expanded", "false");

  await clickSettledCardButton(readFull);

  // The control relabels itself once expanded, so query the new name.
  await expect(
    page.getByRole("button", {
      name: "Show less of the conditions for Bonitas BonStart Plus",
    }),
  ).toHaveAttribute("aria-expanded", "true");
  const catchRest = await page.evaluate(() => {
    const btn = document.querySelector(
      'button[aria-label="Show less of the conditions for Bonitas BonStart Plus"]',
    );
    const id = btn?.getAttribute("aria-controls") ?? "";
    const rest = document.getElementById(id)?.querySelector("[data-catch-rest]");
    return {
      visible: Boolean(rest && getComputedStyle(rest).display !== "none"),
      text: (rest?.textContent ?? "").replace(/\u00a0/g, " ").trim(),
    };
  });
  await expect(catchRest.visible).toBe(true);
  await expect(catchRest.text.endsWith("Chronic medicine from DSP only or 30% co-payment.")).toBe(
    true,
  );
});

test("filtering on a wide viewport glides the surviving cards into place", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await seedTranscript(page);
  await page.getByRole("button", { name: "Compare all 5 options" }).click();
  await expect(page.getByRole("group", { name: "Filter by provider" })).toBeVisible();
  // Let the card entrances settle so the recorder starts from rest.
  await page.evaluate(() => new Promise<null>((resolve) => setTimeout(() => resolve(null), 800)));

  // Arrange: record every deck card's position every 20ms, and pick the
  // last card's provider as the filter. The last card always has cards
  // of other providers before it, so filtering to its provider must
  // move it; a teleport would show only its start and end positions.
  const arrange = await page.evaluate(() => {
    const keyOf = (el: Element) =>
      el.querySelector("h3")?.textContent?.replace(/\s+/g, " ").trim() ?? "";
    const providerOf = (el: Element) =>
      el.querySelector("h3 span")?.textContent?.replace(/\s+/g, " ").trim() ?? "";
    const cards = [...document.querySelectorAll("[data-deck-card]")];
    const lastProvider = providerOf(cards[cards.length - 1]);
    const holder = window as unknown as {
      __layoutSamples?: Record<string, [number, number]>[];
      __layoutTimer?: number;
    };
    const samples: Record<string, [number, number]>[] = [];
    holder.__layoutTimer = window.setInterval(() => {
      const snap: Record<string, [number, number]> = {};
      document.querySelectorAll("[data-deck-card]").forEach((el) => {
        const rect = el.getBoundingClientRect();
        snap[keyOf(el)] = [Math.round(rect.x), Math.round(rect.y)];
      });
      samples.push(snap);
    }, 20);
    holder.__layoutSamples = samples;
    return {
      lastKey: keyOf(cards[cards.length - 1]),
      lastProvider,
      survivorCount: cards.filter((el) => providerOf(el) === lastProvider).length,
    };
  });

  const escaped = arrange.lastProvider.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  await page
    .getByRole("group", { name: "Filter by provider" })
    .getByRole("button", { name: new RegExp(`^${escaped}`) })
    .click();

  // Act settles when only the chosen provider's cards remain...
  await expect
    .poll(() => page.evaluate(() => document.querySelectorAll("[data-deck-card]").length))
    .toBe(arrange.survivorCount);
  // ...plus one glide length, so the recorder sees the whole flight.
  await page.evaluate(() => new Promise<null>((resolve) => setTimeout(() => resolve(null), 700)));
  const samples = await page.evaluate(() => {
    const holder = window as unknown as {
      __layoutSamples?: Record<string, [number, number]>[];
      __layoutTimer?: number;
    };
    if (holder.__layoutTimer) window.clearInterval(holder.__layoutTimer);
    return holder.__layoutSamples ?? [];
  });

  // Assert: the last card started somewhere, ended somewhere else, and
  // was sampled in between (a glide, not a teleport to the new slot).
  const positions = samples
    .map((snap) => snap[arrange.lastKey])
    .filter((pos): pos is [number, number] => Boolean(pos));
  const start = positions[0];
  const end = positions[positions.length - 1];
  if (!start || !end) throw new Error("recorder never saw the last card");
  expect(end[0] !== start[0] || end[1] !== start[1]).toBe(true);
  expect(
    positions.some(
      (pos) =>
        (pos[0] !== start[0] || pos[1] !== start[1]) && (pos[0] !== end[0] || pos[1] !== end[1]),
    ),
  ).toBe(true);
});

test("/quote redirects to the desk", async ({ page }) => {
  await page.goto("/quote");

  await expect(page).toHaveURL(/\/$/);
  await expect(page).toHaveTitle(/QuoteDesk|ClearCompare/i);
});

test("settings switches appearance and it persists", async ({ page }) => {
  await page.goto("/");

  // The dev overlay badge parks over the header corner; production has none.
  await page.evaluate(() =>
    document.querySelectorAll("nextjs-portal").forEach((el) => el.remove()),
  );
  await page.getByRole("button", { name: "Open settings and history" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your details" })).toBeVisible();

  await page.getByRole("radio", { name: "Dark" }).click();
  const theme = await page.evaluate(() => document.documentElement.dataset.theme ?? null);
  await expect(theme).toBe("dark");

  await page.goto("/");
  const themeAfterReload = await page.evaluate(
    () => document.documentElement.dataset.theme ?? null,
  );
  await expect(themeAfterReload).toBe("dark");
});

test("saved quotes compare side by side, differences only by default", async ({ page }) => {
  await page.goto("/");
  const now = Date.now();
  await page.evaluate(
    (seed: string) => {
      localStorage.setItem("truequote.saved", seed);
      return null;
    },
    JSON.stringify([
      {
        productId: "med-a",
        category: "medical",
        provider: "Bonitas",
        name: "BonStart Plus",
        monthlyZar: 4119,
        savedAt: now,
        finePrintCatch: "GP co-payment applies after the tenth visit.",
        riskLabel: "Expected out-of-pocket, year",
        riskZar: 900,
      },
      {
        productId: "med-b",
        category: "medical",
        provider: "Medihelp",
        name: "MedMove",
        monthlyZar: 5544,
        savedAt: now,
        finePrintCatch: "Specialist visits share R1 100 per family a year.",
        riskLabel: "Expected out-of-pocket, year",
        riskZar: 900,
      },
      {
        productId: "med-c",
        category: "medical",
        provider: "Discovery Health",
        name: "Essential Smart",
        monthlyZar: 6996,
        savedAt: now,
        finePrintCatch: "Chronic medicine from DSP only or 30% co-payment.",
        riskLabel: "Expected out-of-pocket, year",
        riskZar: 900,
      },
    ]),
  );
  await page.goto("/");

  await page.getByRole("button", { name: /Compare 3 saved/ }).click();
  await expect(page.getByRole("heading", { name: "Saved quotes" })).toBeVisible();

  const matrixText = await page.evaluate(
    () => document.querySelector("table")?.textContent?.replace(/\s+/g, " ") ?? "",
  );
  await expect(matrixText).toContain("Monthly");
  await expect(matrixText).toContain("R4 119");

  const toggle = page.getByRole("button", { name: "Differences only" });
  // Differences-only is the shared first-visit default on both compare
  // surfaces, so the identical risk row starts filtered out.
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(matrixText).not.toContain("Expected out-of-pocket");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");

  const filteredText = await page.evaluate(
    () => document.querySelector("table")?.textContent?.replace(/\s+/g, " ") ?? "",
  );
  // Turning it off shows the identical risk row (R900 everywhere) again.
  await expect(filteredText).toContain("Expected out-of-pocket");
  await expect(filteredText).toContain("Monthly");
});

test("a saved check fills the follow-up box from the menu above it", async ({ page }) => {
  await seedTranscript(page);
  await seedSavedChecks(page, {
    records: {},
    checks: [
      {
        key: "medical-year:2:2",
        category: "medical",
        label: "Medical aid for a year",
        detail: "2 adults · 2 children",
        fillText: "Price medical aid over twelve months for 2 adults and 2 children.",
        savedAt: Date.now(),
      },
    ],
    invoked: false,
  });

  await page.getByRole("button", { name: "Composer options" }).click();
  await page.getByRole("button", { name: "Saved checks" }).click();
  await expect(page.getByRole("menuitem", { name: /Medical aid for a year/ })).toBeVisible();
  await page.getByRole("menuitem", { name: /Medical aid for a year/ }).click();

  // The kept intent lands in the box for editing; nothing sends, and the
  // reopen is remembered on this device.
  await expect(page.getByLabel("Ask a follow-up")).toHaveValue(
    "Price medical aid over twelve months for 2 adults and 2 children.",
  );
  await expect
    .poll(() =>
      page.evaluate(() => {
        const raw = localStorage.getItem("truequote.checks");
        return raw ? (JSON.parse(raw) as { invoked: unknown }).invoked === true : false;
      }),
    )
    .toBe(true);
});

test("removing a saved check from the menu clears it on this device", async ({ page }) => {
  await seedTranscript(page);
  await seedSavedChecks(page, {
    records: {},
    checks: [
      {
        key: "medical-year:2:2",
        category: "medical",
        label: "Medical aid for a year",
        detail: "2 adults · 2 children",
        fillText: "Price medical aid over twelve months for 2 adults and 2 children.",
        savedAt: Date.now(),
      },
    ],
    invoked: false,
  });

  await page.getByRole("button", { name: "Composer options" }).click();
  await page.getByRole("button", { name: "Saved checks" }).click();
  await expect(page.getByRole("menuitem", { name: /Medical aid for a year/ })).toBeVisible();
  await page.getByRole("button", { name: "Remove Medical aid for a year" }).click();

  await expect(page.getByText(/No saved checks yet/)).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const raw = localStorage.getItem("truequote.checks");
        if (!raw) return 0;
        return (JSON.parse(raw) as { checks: unknown[] }).checks.length;
      }),
    )
    .toBe(0);
});

test("saved checks open from the entry screen composer", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(
    (seedJson: string) => {
      localStorage.setItem("truequote.checks", seedJson);
      return null;
    },
    JSON.stringify({
      records: {},
      checks: [
        {
          key: "medical-year:2:2",
          category: "medical",
          label: "Medical aid for a year",
          detail: "2 adults · 2 children",
          fillText: "Price medical aid over twelve months for 2 adults and 2 children.",
          savedAt: Date.now(),
        },
      ],
      invoked: false,
    }),
  );
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "What are you comparing?" })).toBeVisible();

  await page.getByRole("button", { name: "Composer options" }).click();
  await page.getByRole("button", { name: "Saved checks" }).click();
  await expect(page.getByRole("menuitem", { name: /Medical aid for a year/ })).toBeVisible();
  await page.getByRole("menuitem", { name: /Medical aid for a year/ }).click();

  await expect(page.getByLabel("What are you comparing?")).toHaveValue(
    "Price medical aid over twelve months for 2 adults and 2 children.",
  );
});

// Pointer drag with intermediate timed moves so motion velocity tracking
// sees a flick, not a teleport.
async function dragPointer(
  page: import("@playwright/test").Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
  steps = 14,
) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(
      from.x + ((to.x - from.x) * i) / steps,
      from.y + ((to.y - from.y) * i) / steps,
    );
    await page.waitForTimeout(16);
  }
  await page.mouse.up();
}

test("settings sheet swipes down to dismiss", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open settings and history" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  const handle = page.locator('[role="dialog"] .touch-none').first();
  const box = await handle.boundingBox();
  if (!box) throw new Error("sheet drag handle has no box");
  await dragPointer(
    page,
    { x: box.x + box.width / 2, y: box.y + box.height / 2 },
    { x: box.x + box.width / 2, y: box.y + 420 },
  );
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("saved shelf card swipes right to remove", async ({ page }, testInfo) => {
  // Swipe-remove is a fine-pointer gesture by design (plans/017 item 8);
  // the touch project keeps the X buttons.
  test.skip(
    testInfo.project.name === "mobile-chromium",
    "swipe-remove is fine-pointer only by design",
  );
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const now = Date.now();
  await page.goto("/");
  await page.evaluate(
    (seed: string) => {
      localStorage.setItem("truequote.saved", seed);
      return null;
    },
    JSON.stringify([
      {
        productId: "med-a",
        category: "medical",
        provider: "Bonitas",
        name: "BonStart Plus",
        monthlyZar: 4119,
        savedAt: now,
        finePrintCatch: "GP co-payment applies after the tenth visit.",
        riskLabel: "Expected out-of-pocket, year",
        riskZar: 900,
      },
      {
        productId: "med-b",
        category: "medical",
        provider: "Medihelp",
        name: "MedMove",
        monthlyZar: 5544,
        savedAt: now,
        finePrintCatch: "Specialist visits share R1 100 per family a year.",
        riskLabel: "Expected out-of-pocket, year",
        riskZar: 900,
      },
    ]),
  );
  await page.goto("/");
  await page.getByRole("button", { name: /Compare 2 saved/ }).click();
  await expect(page.getByRole("heading", { name: "Saved quotes" })).toBeVisible();
  const card = page.locator("article", { hasText: "BonStart Plus" }).first();
  const box = await card.boundingBox();
  if (!box) throw new Error("saved card has no box");
  await dragPointer(page, { x: box.x + 36, y: box.y + 28 }, { x: box.x + 320, y: box.y + 28 });
  await expect(page.getByText("Removed Bonitas BonStart Plus.")).toBeVisible();
  await expect(page.locator("article", { hasText: "BonStart Plus" })).toHaveCount(0);
});

test("phone deck swipes to the next card", async ({ browser }, testInfo) => {
  test.skip(
    !["chromium", "mobile-chromium"].includes(testInfo.project.name),
    "touch drag needs CDP (Chromium projects)",
  );
  test.setTimeout(120_000);
  // Own touch context: the desktop Chromium project has no touch input, and
  // CDP touch events are ignored without it.
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: testInfo.project.name === "mobile-chromium",
  });
  const page = await context.newPage();
  try {
    const inputs = { adults: 2, children: 2, childAges: [8, 8] };
    const { searchMedical } = await import("../../src/lib/engine/medical");
    const output = { inputs, ...searchMedical(inputs) };
    await page.addInitScript(
      ({ inputs, output }) => {
        sessionStorage.setItem("truequote.chat", "composed");
        sessionStorage.setItem(
          "truequote.messages.composed",
          JSON.stringify([
            {
              id: "question",
              role: "user",
              parts: [{ type: "text", text: "Compare medical plans" }],
            },
            {
              id: "reply",
              role: "assistant",
              parts: [
                {
                  type: "tool-searchMedicalPlans",
                  toolCallId: "plans",
                  state: "output-available",
                  input: inputs,
                  output,
                },
              ],
            },
          ]),
        );
      },
      { inputs, output },
    );
    await page.goto("/");
    await openReady(page);
    await page.getByText("See all offer details", { exact: true }).click();
    await expect(page.locator("[data-deck-card]").first()).toBeVisible();
    // Sections can nest (section-in-section turns), so several .result-grid
    // scrollers exist; the deck is the widest scrollable one once the cards
    // have rendered (before that, the skeleton widths mislead the pick).
    const scrollerIndex = await page.evaluate(() => {
      const grids = [...document.querySelectorAll(".result-grid")];
      let best = 0;
      grids.forEach((el, i) => {
        if (el.scrollWidth > grids[best].scrollWidth) best = i;
      });
      return best;
    });
    const scroller = page.locator(".result-grid").nth(scrollerIndex);
    await expect(scroller).toBeVisible();
    await scroller.evaluate((el) => el.scrollIntoView({ behavior: "instant", block: "center" }));
    const box = await scroller.boundingBox();
    if (!box) throw new Error("deck scroller has no box");
    const before = await scroller.evaluate((el) => el.scrollLeft);
    const y = box.y + box.height / 2;
    const x0 = box.x + box.width * 0.75;
    const session = await context.newCDPSession(page);
    const pt = (x: number) => ({ x, y, id: 0, radiusX: 12, radiusY: 12, force: 1 });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [pt(x0)],
    });
    for (let i = 1; i <= 12; i++) {
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [pt(x0 - i * 22)],
      });
      await page.waitForTimeout(24);
    }
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect
      .poll(() => scroller.evaluate((el) => el.scrollLeft), { timeout: 10_000 })
      .toBeGreaterThan(before + 100);
  } finally {
    await context.close();
  }
});

test("nested comparisons use the full desktop width", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await seedTranscript(page);
  await page.getByRole("button", { name: "Compare all 5 options" }).click();
  const deck = page
    .locator(".result-grid")
    .filter({ has: page.locator("[data-deck-card]") })
    .last();
  await expect(deck).toHaveCSS("display", "grid");
  const metrics = await deck.evaluate((el) => ({
    width: el.clientWidth,
    available: document.querySelector("#comparison")!.clientWidth,
    overflow: el.scrollWidth - el.clientWidth,
  }));
  expect(metrics.width).toBe(metrics.available);
  expect(metrics.overflow).toBeLessThanOrEqual(1);
});

for (const finish of ["complete", "stop"] as const) {
  test("a draft survives a streaming reply on " + finish, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    // Drive the actual transport parser with a held-open local text stream.
    await page.addInitScript(() => {
      const original = window.fetch;
      window.fetch = (input, init) => {
        if (!String(input).endsWith("/api/generate-ui") || init?.method !== "POST")
          return original(input, init);
        const stream = new ReadableStream({
          start(controller) {
            const send = (part: object) =>
              controller.enqueue(
                new TextEncoder().encode("data: " + JSON.stringify(part) + "\n\n"),
              );
            send({ type: "start", messageId: "slow-reply" });
            send({ type: "text-start", id: "content" });
            send({ type: "text-delta", id: "content", delta: "Which cover do you need?" });
            init.signal?.addEventListener(
              "abort",
              () => controller.error(new DOMException("Cancelled", "AbortError")),
              { once: true },
            );
            window.addEventListener(
              "finish-test-stream",
              () => {
                send({ type: "text-end", id: "content" });
                send({ type: "finish", finishReason: "stop" });
                controller.close();
              },
              { once: true },
            );
          },
        });
        return Promise.resolve(
          new Response(stream, {
            headers: { "Content-Type": "text/event-stream", "x-vercel-ai-ui-message-stream": "v1" },
          }),
        );
      };
    });
    await page.goto("/");
    await page.getByRole("button", { name: "Compare medical aid for my family" }).click();
    await page.getByRole("button", { name: "Send and compare" }).click();
    await expect(page.getByText("Which cover do you need?")).toBeVisible();
    const draft = page.getByLabel("Ask a follow-up");
    await draft.fill("Include day-to-day cover");
    const send = page.getByRole("button", { name: "Send and compare" });
    await expect(send).toHaveCount(0);
    if (finish === "stop") await page.getByRole("button", { name: "Stop this comparison" }).click();
    else await page.evaluate(() => window.dispatchEvent(new Event("finish-test-stream")));
    await expect(send).toBeEnabled();
    await expect(draft).toHaveValue("Include day-to-day cover");
    await expect(page.locator("[data-user-turn]")).toHaveCount(1);
  });
}

test.describe("Interactive comparisons", () => {
  test("side by side keeps both catches and appends to the draft", async ({ page }) => {
    await seedTranscript(page);
    const composer = page.getByRole("textbox", { name: "Ask a follow-up" });
    await composer.fill("Keep this question");
    await page.getByRole("button", { name: "Side by side", exact: true }).click();
    const pair = page.getByRole("region", { name: "Compare two offers" });
    await pair.getByRole("button", { name: /^Second offer/ }).click();
    await page
      .getByRole("radio", { name: /Bestmed/ })
      .first()
      .click();
    await pair.getByRole("checkbox", { name: "Differences only" }).check();
    await pair.getByRole("button", { name: "Read all conditions" }).click();
    await pair.getByRole("button", { name: "Ask about these two" }).click();

    await expect(pair).toContainText("What to watch for");
    await expect(pair).toContainText("co-payment");
    await expect(composer).toHaveValue(
      /^Keep this question\nWhat are the main trade-offs between Bonitas.*Bestmed/,
    );
    await expect(composer).toBeFocused();
  });

  test("scenario B copies A and switching back restores independent edits", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await seedTranscript(page);
    await page.getByRole("button", { name: "Composer options" }).click();
    await page.getByRole("button", { name: "Open adjust details controls" }).click();
    const sheet = page.getByRole("dialog", { name: "Adjust details" });
    const increment = sheet.getByRole("button", { name: "Increase adults" });
    await increment.click();
    await sheet.getByRole("radio", { name: "Scenario B" }).click();
    await increment.click();
    await sheet.getByRole("radio", { name: "Scenario A" }).click();
    const adults = sheet.getByRole("textbox", { name: "Adults" });
    await adults.waitFor();
    const a = await adults.inputValue();
    await sheet.getByRole("radio", { name: "Scenario B" }).click();

    expect(a).toBe("3");
    await expect(adults).toHaveValue("4");
  });

  test("offline keeps a draft until the connection returns", async ({ page, context }) => {
    await seedTranscript(page);
    const composer = page.getByRole("textbox", { name: "Ask a follow-up" });
    await composer.fill("Explain this plan");
    await context.setOffline(true);
    await page.getByText(/You’re offline\. Queue drafts here/).waitFor();
    await composer.press("Enter");
    await context.setOffline(false);

    await expect(composer).toHaveValue("Explain this plan");
    await expect(page.getByRole("button", { name: "Send and compare" })).toBeEnabled();
  });

  test("conversation tools can be dismissed and add a question without submitting", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await seedTranscript(page);
    const trigger = page.getByRole("button", { name: "Open settings and history" });
    await page.getByRole("button", { name: "Side by side", exact: true }).waitFor();
    await trigger.click();
    await page.keyboard.press("Escape");
    await trigger.press("Enter");
    await page.getByText("Conversation tools", { exact: true }).click();
    await page.getByRole("button", { name: /Which co-payments/ }).click();
    const composer = page.getByRole("textbox", { name: "Ask a follow-up" });

    await expect(composer).toHaveValue("Which co-payments should I plan for?");
    await expect(page.getByRole("dialog", { name: "Desk menu" })).toBeHidden();
    await expect(composer).toBeFocused();
  });

  test("scenario B never replaces the tab draft on dismissal", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await seedTranscript(page);
    await page.getByRole("button", { name: "Composer options" }).click();
    const adjust = page.getByRole("button", { name: "Open adjust details controls" });
    const sheet = page.getByRole("dialog", { name: "Adjust details" });
    await adjust.click();
    const increment = sheet.getByRole("button", { name: "Increase adults" });
    await increment.click();
    await sheet.getByRole("radio", { name: "Scenario B" }).click();
    await increment.click();
    await sheet.getByRole("button", { name: "Close", exact: true }).click();
    await sheet.waitFor({ state: "hidden" });
    await page.getByRole("button", { name: "Composer options" }).click();
    await adjust.click();

    await expect(sheet.getByRole("radio", { name: "Scenario A" })).toBeChecked();
    await expect(sheet.getByRole("textbox", { name: "Adults" })).toHaveValue("3");
  });
});

test("a charge reply returns focus to the draft", async ({ page }) => {
  await seedTranscript(page);
  await page.getByRole("button", { name: "Compare all 5 options" }).click();
  await page
    .getByRole("button", { name: "View details for Bonitas BonStart Plus and shortlist" })
    .click();
  await page.getByRole("button", { name: "Ask about this catch" }).click();
  await expect(page.getByRole("button", { name: "Remove reply reference" })).toBeVisible();
  await expect(page.getByLabel("Ask a follow-up")).toBeFocused();
});

test.describe("new chat suggestions", () => {
  const composerLabel = "What are you comparing?";
  const suggestionGroup = (page: import("@playwright/test").Page) =>
    page.getByRole("group", { name: "Suggested prompts" });

  async function openSuggestions(page: import("@playwright/test").Page) {
    await page.goto("/");
    await openReady(page);
    await suggestionGroup(page).waitFor();
  }

  async function tabTo(page: import("@playwright/test").Page, name: string) {
    for (let index = 0; index < 16; index++) {
      const focused = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        return el ? el.getAttribute("aria-label") || el.textContent?.trim() || "" : "";
      });
      if (focused === name) return;
      await page.keyboard.press("Tab");
    }
    throw new Error(`Could not reach ${name} with Tab`);
  }

  test("keeps the composer still across rounds at a 320px phone width", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await openSuggestions(page);
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return null;
    });

    const read = () =>
      page.evaluate(() => {
        const composer = document.querySelector(".welcome-composer")!;
        const stage = document.querySelector("[data-suggestion-set]")!.parentElement!;
        const composerTop = Math.round(composer.getBoundingClientRect().top);
        const stageTop = Math.round(stage.getBoundingClientRect().top);
        return {
          gap: composerTop - stageTop,
          stageHeight: Math.round(stage.getBoundingClientRect().height),
          pillHeights: [...document.querySelectorAll("[data-suggestion-set] button")].map((pill) =>
            Math.round(pill.getBoundingClientRect().height),
          ),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });

    const reads = [await read()];
    for (const label of ["Personal loan", "Hospital plan"]) {
      await page.getByRole("button", { name: "Next suggestions" }).click();
      await page.getByRole("button", { name: label, exact: true }).waitFor();
      reads.push(await read());
    }

    expect(new Set(reads.map((entry) => entry.stageHeight)).size).toBe(1);
    const gaps = reads.map((entry) => entry.gap);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThanOrEqual(1);
    expect(reads.flatMap((entry) => entry.pillHeights).every((height) => height >= 44)).toBe(true);
    expect(Math.max(...reads.map((entry) => entry.overflow))).toBe(0);
  });

  test("Tab reaches a suggestion pill and Enter fills the composer", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openSuggestions(page);

    await tabTo(page, "Medical aid");
    await page.keyboard.press("Enter");

    await expect(page.getByLabel(composerLabel)).toHaveValue(
      "Compare medical aid for 2 adults and 2 children in Gauteng.",
    );
    await expect(page.getByLabel(composerLabel)).toBeFocused();
    await expect(page.getByRole("heading", { name: "What are you comparing?" })).toBeVisible();
  });

  test("Space advances Next and Enter toggles Pause then Resume from the keyboard", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openSuggestions(page);

    await tabTo(page, "Next suggestions");
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: "Personal loan" })).toBeVisible();

    await page.getByRole("button", { name: "Pause suggestions" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "Resume suggestions" })).toBeVisible();
    await expect(page.locator("[data-new-chat-suggestions]")).toHaveAttribute(
      "data-paused",
      "true",
    );

    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: "Pause suggestions" })).toBeVisible();
    await expect(page.locator("[data-new-chat-suggestions]")).not.toHaveAttribute(
      "data-paused",
      "true",
    );
  });

  test("the outgoing set drifts down and the incoming set arrives from above", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openSuggestions(page);
    await page.evaluate(() => {
      const stage = document.querySelector("[data-suggestion-set]")!.parentElement!;
      const next = document.querySelector<HTMLButtonElement>(
        'button[aria-label="Next suggestions"]',
      )!;
      const samples = {
        leaving: [] as number[],
        entering: [] as number[],
        leavingPointerEventsNone: false,
      };
      (window as unknown as { __suggestionSamples?: typeof samples }).__suggestionSamples = samples;
      next.addEventListener(
        "click",
        () => {
          const start = performance.now();
          const tick = () => {
            for (const set of stage.querySelectorAll<HTMLElement>("[data-suggestion-set]")) {
              const style = getComputedStyle(set);
              const y = Math.round(new DOMMatrixReadOnly(style.transform).m42);
              const id = set.getAttribute("data-suggestion-set");
              if (id === "cover-and-car") {
                samples.leaving.push(y);
                if (style.pointerEvents === "none") samples.leavingPointerEventsNone = true;
              }
              if (id === "borrowing") samples.entering.push(y);
            }
            if (performance.now() - start < 700) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        },
        { once: true, capture: true },
      );
      return null;
    });

    await page.getByRole("button", { name: "Next suggestions" }).click();
    await page.getByRole("button", { name: "Personal loan", exact: true }).waitFor();
    const motion = await page.evaluate(
      () =>
        (
          window as unknown as {
            __suggestionSamples?: {
              leaving: number[];
              entering: number[];
              leavingPointerEventsNone: boolean;
            };
          }
        ).__suggestionSamples ?? null,
    );

    expect(motion?.leaving).toContain(0);
    expect(motion?.leaving.some((y) => y > 0 && y <= 14)).toBe(true);
    expect(motion?.entering.some((y) => y < 0 && y >= -14)).toBe(true);
    expect(motion?.leavingPointerEventsNone).toBe(true);
  });

  test("reduced motion swaps suggestion sets with opacity only", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 390, height: 844 });
    await openSuggestions(page);
    await page.evaluate(() => {
      const stage = document.querySelector("[data-suggestion-set]")!.parentElement!;
      const next = document.querySelector<HTMLButtonElement>(
        'button[aria-label="Next suggestions"]',
      )!;
      const samples = { transforms: [] as string[], opacities: [] as string[] };
      (window as unknown as { __suggestionMotion?: typeof samples }).__suggestionMotion = samples;
      next.addEventListener(
        "click",
        () => {
          const start = performance.now();
          const tick = () => {
            for (const set of stage.querySelectorAll<HTMLElement>("[data-suggestion-set]")) {
              const style = getComputedStyle(set);
              samples.transforms.push(style.transform);
              samples.opacities.push(style.opacity);
            }
            if (performance.now() - start < 700) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        },
        { once: true, capture: true },
      );
      return null;
    });

    await page.getByRole("button", { name: "Next suggestions" }).click();
    await page.getByRole("button", { name: "Personal loan", exact: true }).waitFor();
    const samples = await page.evaluate(
      () =>
        (
          window as unknown as {
            __suggestionMotion?: { transforms: string[]; opacities: string[] };
          }
        ).__suggestionMotion ?? null,
    );

    expect(samples?.transforms.length).toBeGreaterThan(1);
    expect(samples?.transforms.every((transform) => transform === "none")).toBe(true);
    expect(samples?.opacities.length).toBeGreaterThan(1);
  });

  test.describe("touch input", () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

    test("a tap on a suggestion fills the composer", async ({ page }) => {
      await openSuggestions(page);

      await page.getByRole("button", { name: "Car cover", exact: true }).tap();

      await expect(page.getByLabel(composerLabel)).toHaveValue(
        "Compare car cover for a car worth R250\u00a0000.",
      );
      await expect(page.getByLabel(composerLabel)).toBeFocused();
    });

    test("taps on Next, Pause and Resume drive the strip", async ({ page }) => {
      await openSuggestions(page);

      await page.getByRole("button", { name: "Next suggestions" }).tap();
      await expect(page.getByRole("button", { name: "Personal loan", exact: true })).toBeVisible();

      await page.getByRole("button", { name: "Pause suggestions" }).tap();
      await expect(page.getByRole("button", { name: "Resume suggestions" })).toBeVisible();
      await expect(page.locator("[data-new-chat-suggestions]")).toHaveAttribute(
        "data-paused",
        "true",
      );

      await page.getByRole("button", { name: "Resume suggestions" }).tap();
      await expect(page.getByRole("button", { name: "Pause suggestions" })).toBeVisible();
      await expect(page.locator("[data-new-chat-suggestions]")).not.toHaveAttribute(
        "data-paused",
        "true",
      );
    });

    test("a cancelled touch press does not choose a suggestion", async ({ page }) => {
      await openSuggestions(page);

      await page.evaluate(() => {
        const pill = [...document.querySelectorAll("[data-suggestion-set] button")].find(
          (el) => el.textContent?.trim() === "Medical aid",
        )!;
        pill.dispatchEvent(
          new PointerEvent("pointerdown", {
            bubbles: true,
            pointerType: "touch",
            pointerId: 42,
            isPrimary: true,
          }),
        );
        pill.dispatchEvent(
          new PointerEvent("pointercancel", {
            bubbles: true,
            pointerType: "touch",
            pointerId: 42,
            isPrimary: true,
          }),
        );
        return null;
      });

      await expect(page.getByLabel(composerLabel)).toHaveValue("");
      await expect(page.locator("[data-new-chat-suggestions]")).not.toHaveAttribute(
        "data-paused",
        "true",
      );
    });
  });
});
