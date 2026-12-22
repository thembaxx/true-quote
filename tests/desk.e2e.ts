import { readFileSync } from "node:fs";
import { describe, test } from "@e2e-dev/web";
import type { WebFixtures } from "@e2e-dev/web";
import { expect } from "e2e";

// Local fast tier: the e2e mirror of tests/e2e/desk.spec.ts (the Playwright
// matrix that gates CI). No agent steps and no model configured, so exact
// locators and assertions only — the same result on every run. When desk
// behaviour changes, change both files; the Playwright suite stays the
// cross-browser authority.

describe("desk", () => {
  // Seeds a finished turn so the desk renders its docked follow-up composer.
  async function seedTranscript({ app, browser }: Pick<WebFixtures, "app" | "browser">) {
    const fixture = JSON.parse(
      readFileSync(new URL("./fixtures/medical-transcript.json", import.meta.url), "utf8"),
    ) as { chatId: string; messages: unknown };
    await app.open("/");
    await browser.evaluate((seedJson: string) => {
      const seed = JSON.parse(seedJson) as { chatId: string; messages: unknown };
      sessionStorage.setItem("truequote.chat", seed.chatId);
      sessionStorage.setItem(`truequote.messages.${seed.chatId}`, JSON.stringify(seed.messages));
      return null;
    }, JSON.stringify(fixture));
    await app.open("/");
  }

  test(
    "a finished comparison can be paused and stopped on mobile",
    { tags: ["cards"] },
    async ({ screen, app, browser }) => {
      await browser.setViewport({ width: 320, height: 800 });
      await seedTranscript({ app, browser });
      const read = screen.getByRole("button", "Read aloud on device");
      await read.waitFor();
      await browser.evaluate(() => {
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
        return null;
      });
      await screen.getByRole("button", "Voice settings").click();
      await screen.getByRole("button", "Preview voice").click();
      await screen.getByRole("button", "Stop preview").click();
      await screen.getByRole("button", "Save settings").click();
      await read.click();
      await screen.getByRole("button", "Pause").click();
      await screen.getByRole("button", "Resume").click();
      await screen.getByRole("button", "Stop reading").click();

      await expect(read).toBeVisible();
      await expect(screen.getByRole("button", "Stop reading")).toHaveCount(0);
      const overflow = await browser.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);
    },
  );

  test(
    "a charge reply returns focus to the draft",
    { tags: ["followup", "cards"] },
    async ({ app, browser, screen }) => {
      await seedTranscript({ app, browser });
      await screen.getByRole("button", "Compare all 5 options").click();
      await screen
        .getByRole("button", "View details for Bonitas BonStart Plus and shortlist")
        .click();
      await screen.getByRole("button", "Ask about this catch").click();
      await expect(screen.getByRole("button", "Remove reply reference")).toBeVisible();
      await expect(screen.getByLabel("Ask a follow-up")).toBeFocused();
    },
  );

  test("a local GP question opens a keyboard-accessible pair and exact visit count", async ({
    screen,
    app,
    browser,
  }) => {
    await browser.setViewport({ width: 320, height: 800 });
    await seedTranscript({ app, browser });
    await screen.getByLabel("Ask a follow-up").fill("What if we visit the GP more often?");
    await screen.getByRole("button", "Send and compare").click();
    await screen.getByLabel("Exact visits per year").fill("7");
    await expect(screen.getByText(/GP visits per year · 7/)).toBeVisible();
    await screen.getByRole("button", /^Plan 1 ·/).click();
    await expect(screen.getByText("Already selected alongside this plan")).toBeVisible();
    await screen.getByRole("button", "Done").click();
    await expect(screen.getByRole("button", /^Plan 1 ·/)).toBeFocused();
    const overflow = await browser.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
  test("a catch question keeps its evidence after refresh", async ({ screen, app, browser }) => {
    await browser.setViewport({ width: 360, height: 800 });
    await seedTranscript({ app, browser });
    await screen.getByRole("button", "Compare all 5 options").click();
    await screen
      .getByRole("button", "View details for Bonitas BonStart Plus and shortlist")
      .click();
    await screen.getByRole("button", "Ask about this catch").click();
    await screen.getByLabel("Ask a follow-up").fill("Why would I pay that?");
    await screen.getByRole("button", "Send and compare").click();
    await expect(screen.getByText("Compare catches across options")).toBeVisible();
    await app.open("/");
    await screen.getByRole("button", "Back to original answer").click();
    await screen.getByRole("button", "Compare all 5 options").click();
    await expect(
      screen.getByRole("button", "View details for Bonitas BonStart Plus and shortlist"),
    ).toBeVisible();
  });
  test(
    "a named branch restores the earlier comparison",
    { tags: ["followup"] },
    async ({ app, screen, browser }) => {
      await browser.setViewport({ width: 390, height: 844 });
      await seedTranscript({ app, browser });
      const openTools = async () => {
        await screen.getByRole("button", "Open settings and history").click();
        await screen.getByText("Conversation tools", { exact: true }).click();
      };
      await openTools();
      const menu = screen.getByRole("navigation", "Conversation tools");
      await menu.getByText("Branches · Original").click();
      await menu.getByLabel("Branch name").fill("Hospital only");
      await menu.getByRole("button", "Create branch").click();

      await openTools();
      await menu.getByText("Branches · Hospital only").click();
      await expect(menu.getByRole("button", "Open Original")).toBeVisible();
      await screen.getByRole("button", "Close").click();
      await screen.getByRole("button", "Back to original").click();
      await openTools();
      await expect(menu.getByText("Branches · Original")).toBeVisible();
      await screen.getByRole("button", "Close").click();
      await screen.getByRole("button", "Compare all 5 options").click();
      await expect(
        screen.getByRole("button", "View details for Bonitas BonStart Plus and shortlist"),
      ).toBeVisible();
    },
  );

  test(
    "a kept GP scenario reopens after the tab session ends",
    { tags: ["cards"] },
    async ({ app, screen, browser }) => {
      await seedTranscript({ app, browser });
      await screen.getByText("More comparison tools").click();
      const gp = screen.getByText("Can GP visits change which plan costs less?");
      await gp.click();
      await screen.getByLabel("Scenario name").fill("Winter visits");
      await screen.getByRole("button", "Keep scenario").click();
      await screen.getByText(/Saved on this device/).waitFor();
      await browser.evaluate(() => {
        sessionStorage.clear();
        return null;
      });
      await app.open("/");
      await screen.getByRole("button", "Open settings and history").click();
      await screen.getByText("Comparison history", { exact: true }).click();
      await screen.getByText(/Saved comparisons on this device/).click();
      await screen.getByRole("button", /^GP scenarios/).click();
      await screen.getByText("More comparison tools").click();
      await gp.click();
      await expect(screen.getByLabel("Rename scenario 1")).toHaveValue("Winter visits");
    },
  );

  test(
    "a local PDF can supply the monthly baseline after review",
    { tags: ["cards"] },
    async ({ app, screen, browser }) => {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF();
      doc.text("Monthly premium: R1 234.56", 10, 20);
      await seedTranscript({ app, browser });
      await screen.getByText("More comparison tools").click();
      await screen.getByText("Ask about a figure or check my budget").click();
      await screen.getByText("Compare with what I pay and set limits").click();
      await screen.getByText("Import an existing quote").click();
      await screen.getByLabel("Existing quote").setInputFiles({
        name: "test.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from(doc.output("arraybuffer")),
      });
      await screen.getByLabel("Confirm rand amount").fill("1 235,67");
      await screen.getByRole("button", "Use as current payment").click();
      await expect(screen.getByLabel("What I pay now per month (R)")).toHaveValue("1235.67");
    },
  );

  test(
    "a scanned PDF reads its printed payment locally",
    { tags: ["cards"] },
    async ({ app, screen, browser }) => {
      const { jsPDF } = await import("jspdf");
      await seedTranscript({ app, browser });
      await screen.getByText("More comparison tools").click();
      const scan = await browser.evaluate(() => {
        const canvas = document.createElement("canvas");
        canvas.width = 1400;
        canvas.height = 650;
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, 1400, 650);
        ctx.fillStyle = "black";
        ctx.font = "52px Arial";
        ctx.fillText("Monthly premium: R1 234.56", 80, 180);
        ctx.fillText("Quote summary", 80, 320);
        return canvas.toDataURL("image/png");
      });
      const doc = new jsPDF();
      doc.addImage(scan, "PNG", 10, 10, 190, 88);
      await screen.getByText("Ask about a figure or check my budget").click();
      await screen.getByText("Compare with what I pay and set limits").click();
      await screen.getByText("Import an existing quote").click();
      await screen.getByLabel("Existing quote").setInputFiles({
        name: "scan.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from(doc.output("arraybuffer")),
      });
      await screen.getByRole("button", "Use as current payment").click();
      await expect(screen.getByLabel("What I pay now per month (R)")).toHaveValue("1234.56");
    },
  );

  test(
    "typing instead preserves the docked intake draft",
    { tags: ["followup"] },
    async ({ app, browser, screen }) => {
      await browser.setViewport({ width: 390, height: 844 });
      await seedIntakeTranscript({ app, browser });
      const age = screen.getByLabel("Child 1 age");
      await age.pressSequentially("7");
      await screen.getByRole("button", "Type instead").click();
      await screen.getByLabel("Ask a follow-up").fill("My other question");
      await screen.getByRole("button", /Resume details/).click();
      await expect(age).toHaveValue("7");
      await expect(screen.getByLabel("Ask a follow-up")).toHaveValue("My other question");
    },
  );

  // Seeds a turn whose intake card asks only for child ages, so the card must
  // seed its inputs from the counts the prompt stated instead of re-asking.
  async function seedIntakeTranscript({ app, browser }: Pick<WebFixtures, "app" | "browser">) {
    const fixture = JSON.parse(
      readFileSync(new URL("./fixtures/intake-transcript.json", import.meta.url), "utf8"),
    ) as { chatId: string; messages: unknown };
    await app.open("/");
    await browser.evaluate((seedJson: string) => {
      const seed = JSON.parse(seedJson) as { chatId: string; messages: unknown };
      sessionStorage.setItem("truequote.chat", seed.chatId);
      sessionStorage.setItem(`truequote.messages.${seed.chatId}`, JSON.stringify(seed.messages));
      return null;
    }, JSON.stringify(fixture));
    await app.open("/");
  }

  // Seeds device saved-check state (repeat counts and kept checks) over a
  // seeded transcript, so the offer and the composer menu render from stored
  // shapes with no model in the loop.
  async function seedSavedChecks(
    { app, browser }: Pick<WebFixtures, "app" | "browser">,
    state: unknown,
  ) {
    await browser.evaluate((seedJson: string) => {
      localStorage.setItem("truequote.checks", seedJson);
      return null;
    }, JSON.stringify(state));
    await app.open("/");
  }

  test(
    "an ages-only intake card seeds its inputs from the counts the prompt stated",
    { tags: ["desk"] },
    async ({ app, screen, browser }) => {
      await seedIntakeTranscript({ app, browser });

      const firstAge = screen.getByLabel("Child 1 age");
      await expect(firstAge).toBeVisible();
      await expect(screen.getByLabel("Child 2 age")).toBeVisible();
      await expect(screen.getByText("How many adults are on the policy?")).toHaveCount(0);

      await firstAge.pressSequentially("7");
      await screen.getByLabel("Child 2 age").pressSequentially("9");
      await screen.getByRole("button", "Review").click();

      // The stated counts ride along as already-given context at review.
      await expect(screen.getByText("Already given")).toBeVisible();
      await expect(screen.getByText(/^2 adults$/)).toBeVisible();
      await expect(screen.getByText(/^2 children$/)).toBeVisible();
    },
  );

  test("the desk renders its empty state", { tags: ["desk"] }, async ({ app, screen }) => {
    await app.open("/");

    // First visit lands on the hero; the setup is opt-in, never auto-opened.
    await expect(screen.getByRole("heading", "What would you like to compare?")).toHaveCount(0);
    await screen.getByRole("button", "Open settings and history").click();
    await screen.getByRole("button", "Set comparison defaults").click();
    await expect(screen.getByRole("heading", "What would you like to compare?")).toBeVisible();

    await screen.getByRole("button", "Close setup").click();

    await expect(screen.getByRole("heading", "What are you comparing?")).toBeVisible();
    await expect(screen.getByLabel("What are you comparing?")).toBeVisible();
    await expect(screen.getByRole("group", "Example comparisons")).toBeVisible();
    await expect(screen.getByRole("button", "Send and compare")).toBeDisabled();
  });

  test(
    "an example chip fills the composer instead of sending",
    { tags: ["desk"] },
    async ({ app, screen }) => {
      await app.open("/");

      await expect(screen.getByRole("group", "Example comparisons")).toBeVisible();

      await screen.getByRole("button", "Compare medical aid for my family").click();

      // The full worked prompt lands in the composer for editing; nothing is sent.
      await expect(screen.getByLabel("What are you comparing?")).toHaveValue(
        "Compare medical aid for my family",
      );
      await expect(screen.getByRole("button", "Send and compare")).toBeEnabled();
      await expect(screen.getByRole("heading", "What are you comparing?")).toBeVisible();
    },
  );

  test(
    "onboarding calibrates medical aid and runs the comparison",
    { tags: ["desk"] },
    async ({ app, screen, browser }) => {
      await app.open("/");

      // Open the opt-in setup, then wait for the dialog itself before clicking
      // its tile: racing hydration resolves /Medical aid/ to the entry example
      // card behind the dialog, whose subtree then intercepts every click
      // retry until timeout.
      await screen.getByRole("button", "Open settings and history").click();
      await screen.getByRole("button", "Set comparison defaults").click();
      await expect(screen.getByRole("heading", "What would you like to compare?")).toBeVisible();
      await screen.getByRole("button", /Medical aid/).click();
      await screen.getByRole("button", "Continue").click();
      await expect(screen.getByRole("heading", "Which catch matters most to you?")).toBeVisible();

      await screen.getByRole("button", "Network hospital restrictions").click();
      await screen.getByRole("button", "Continue").click();
      await expect(screen.getByRole("heading", "Check your details")).toBeVisible();
      await expect(screen.getByText(/Optional, kept on this device/)).toBeVisible();

      await screen.getByRole("button", "Increase adults").click();
      await screen.getByRole("button", "Zero hospital co-payment").click();
      await screen.getByRole("button", "Show side-by-side quotes").click();

      // Finishing runs the comparison straight away (no celebratory pause):
      // the built prompt is the
      // sent turn, and the calibration rides in the URL.
      await expect(browser).toHaveURL(/category=medical&adults=3&children=2/);
      await expect(
        screen
          .getByRole("region", "Comparison results")
          .getByText(/Compare medical aid for 3 adults and 2 children/),
      ).toBeVisible();
      await expect(
        screen.getByRole("region", "Comparison results").getByText(/zero hospital co-payment/),
      ).toBeVisible();
      await expect(
        screen.getByRole("region", "Comparison results").getByText(/network hospital restrictions/),
      ).toBeVisible();
      await expect(screen.getByRole("heading", "What would you like to compare?")).toHaveCount(0);

      // Done on this device: a reload without the URL snapshot keeps it closed.
      await app.open("/");
      await expect(screen.getByRole("heading", "What would you like to compare?")).toHaveCount(0);
    },
  );

  test(
    "settings replays onboarding and an abort keeps the saved calibration",
    { tags: ["desk"] },
    async ({ app, screen, browser }) => {
      await app.open("/");
      await browser.evaluate(() => {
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
      await app.open("/");

      // The dev overlay badge parks over the header corner and intercepts
      // the tap point; production has no overlay.
      await browser.evaluate(() => {
        document.querySelectorAll("nextjs-portal").forEach((el) => el.remove());
        return null;
      });
      await screen.getByRole("button", "Open settings and history").click();
      await expect(screen.getByRole("heading", "Getting started")).toBeVisible();
      await screen.getByRole("button", /Set comparison defaults/).click();

      // Pre-filled from the saved calibration: car is already chosen.
      await expect(screen.getByRole("heading", "What would you like to compare?")).toBeVisible();
      await screen.getByRole("button", "Continue").click();
      await expect(screen.getByRole("heading", "Which catch matters most to you?")).toBeVisible();
      await screen.getByRole("button", "Continue").click();
      await expect(screen.getByRole("button", /R400\s000/)).toHaveAttribute("aria-pressed", "true");

      // Closing mid-replay discards the draft; the stored calibration stays.
      await screen.getByRole("button", "Close setup").click();
      await expect(screen.getByRole("heading", "Check your details")).toHaveCount(0);
      await expect
        .poll(() =>
          browser.evaluate(() => {
            const stored = JSON.parse(localStorage.getItem("truequote.onboarding") ?? "{}") as {
              done?: boolean;
              calibration?: { valueZar?: number };
            };
            return stored.calibration?.valueZar ?? null;
          }),
        )
        .toBe(400000);
    },
  );

  test("typing an intent enables sending", { tags: ["desk"] }, async ({ app, screen, browser }) => {
    await app.open("/");

    // Keystrokes that land before the launch splash lifts are swallowed when
    // the composer hydrates (the same slow-engine window as the tap in the
    // empty-state test); a person cannot tap through the splash, but
    // scripted focus can. Wait for IntentBar's mount signal and for the
    // splash (rendered until the chat id mints) to be gone, then type.
    await expect
      .poll(async () =>
        browser.evaluate(
          () =>
            performance.getEntriesByName("quotedesk.editable").length > 0 &&
            !document.querySelector(".launch-mark"),
        ),
      )
      .toBe(true);

    // Real keystrokes, not fill(): fill() sets the value directly and fires no
    // key events, so it would not prove the composer reacts to typing.
    await screen
      .getByLabel("What are you comparing?")
      .pressSequentially("Compare medical aid for my family.");

    await expect(screen.getByRole("button", "Send and compare")).toBeEnabled();
  });

  test("help answers are readable in place", { tags: ["help"] }, async ({ app, screen }) => {
    await app.open("/help");

    await expect(screen.getByRole("heading", "Where do the prices come from?")).toBeVisible();
    await expect(screen.getByText(/Every rand on a card matches a line/)).toBeVisible();
  });

  test(
    "privacy contents links jump to their sections",
    { tags: ["privacy"] },
    async ({ app, screen, browser }) => {
      await app.open("/privacy");

      await screen.getByRole("link", /Your rights/).click();

      await expect(browser).toHaveURL(/#your-rights$/);
      await expect(screen.getByRole("heading", "Your rights")).toBeVisible();
    },
  );

  test("the desk renders at phone width", { tags: ["desk"] }, async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 390, height: 844 });
    await app.open("/");

    // A phone visitor lands on the hero; the setup opens only on tap.
    await expect(screen.getByRole("heading", "What are you comparing?")).toBeVisible();
    // The dev overlay badge parks over the header corner at phone widths.
    await browser.evaluate(() => {
      document.querySelectorAll("nextjs-portal").forEach((el) => el.remove());
      return null;
    });
    await screen.getByRole("button", "Open settings and history").click();
    await screen.getByRole("button", "Set comparison defaults").click();
    await expect(screen.getByRole("heading", "What would you like to compare?")).toBeVisible();
    await screen.getByRole("button", "Close setup").click();

    await expect(screen.getByRole("heading", "What are you comparing?")).toBeVisible();
    await expect(screen.getByLabel("What are you comparing?")).toBeVisible();
  });

  test(
    "the docked follow-up field keeps focus while scrolling on a phone",
    { tags: ["followup", "cards"] },
    async ({ app, screen, browser }) => {
      await browser.setViewport({ width: 390, height: 844 });
      await seedTranscript({ app, browser });

      // The editable field must survive scrolling without losing native focus.
      const field = screen.getByLabel("Ask a follow-up");
      await expect(field).toBeVisible();
      await expect(screen.getByRole("button", "Send and compare")).toBeVisible();
      // Wait for the seeded reply before scrolling.
      await expect(screen.getByRole("heading", "Bonitas")).toBeVisible();
      await browser.evaluate(() => {
        window.scrollTo({ top: 600, behavior: "instant" });
        return null;
      });
      await expect(field).toHaveAttribute("placeholder", "Follow up…");
      await expect(screen.getByRole("button", "Send and compare")).toBeVisible();

      // The dev server's overlay badge parks over the bottom corner at phone
      // widths and intercepts the tap point; production has no overlay.
      await browser.evaluate(() => {
        document.querySelectorAll("nextjs-portal").forEach((el) => el.remove());
        return null;
      });
      await field.click();

      // The same node now holds focus, wears the expanded follow-up dress (not
      // the entry placeholder) and offers the send button.
      await expect(field).toBeFocused();
      await expect(field).toHaveAttribute("placeholder", "Follow up…");
      await expect(screen.getByRole("button", "Send and compare")).toBeVisible();

      // Focus and the keyboard opening scroll the page on a phone. That scroll
      // must not collapse the bar back to the pill and drop the field. Give the
      // scroll-driven collapse time to settle, then check focus survived it.
      await browser.evaluate(() => {
        window.scrollTo({ top: 900, behavior: "instant" });
        return null;
      });
      await browser.evaluate(
        () => new Promise<null>((resolve) => setTimeout(() => resolve(null), 400)),
      );
      await expect(field).toBeFocused();
      await expect(screen.getByRole("button", "Send and compare")).toBeVisible();

      await field.pressSequentially("What if the excess is lower?");

      await expect(screen.getByRole("button", "Send and compare")).toBeEnabled();
    },
  );

  test(
    "the follow-up stays editable at compact phone width",
    { tags: ["followup", "cards"] },
    async ({ app, screen, browser }) => {
      await browser.setViewport({ width: 320, height: 568 });
      await seedTranscript({ app, browser });

      const field = screen.getByLabel("Ask a follow-up");
      await expect(field).toBeVisible();
      await expect(field).toHaveAttribute("placeholder", "Follow up…");

      // Same dev-overlay badge as above: it covers the bottom corner here.
      await browser.evaluate(() => {
        document.querySelectorAll("nextjs-portal").forEach((el) => el.remove());
        return null;
      });
      await field.click();

      await expect(field).toBeFocused();
      await expect(field).toHaveAttribute("placeholder", "Follow up…");
      await expect(screen.getByRole("button", "Send and compare")).toBeVisible();
    },
  );

  test(
    "the what-if sheet fits the screen at phone width",
    { tags: ["desk", "cards"] },
    async ({ app, screen, browser }) => {
      await browser.setViewport({ width: 390, height: 844 });
      await seedTranscript({ app, browser });

      await screen.getByRole("button", "Composer options").click();
      await screen.getByRole("button", "Open adjust details controls").click();
      await expect(screen.getByRole("dialog")).toBeVisible();

      // Every control in the sheet sits inside the sheet's own box: the
      // implicit grid column used to size to the widest slider and push
      // the stepper + buttons past the right edge at phone width.
      const overflow = await browser.evaluate(() => {
        const el = document.querySelector("[role=dialog]");
        if (!el) return -1;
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
      await expect(screen.getByRole("button", "Increase adults")).toBeVisible();
    },
  );

  test(
    "sections stack at phone width and caveats precede sources",
    { tags: ["desk", "cards"] },
    async ({ app, screen, browser }) => {
      await browser.setViewport({ width: 390, height: 844 });
      await seedTranscript({ app, browser });
      await screen.getByRole("button", "Compare all 5 options").click();

      // The comparison root wraps whole sections: on a phone those panels
      // stack full-width and scroll with the page, not side-by-side swipe
      // items, and "Worth knowing" reads before the source row.
      await expect(screen.getByRole("button", /\d+ figures matched/)).toBeVisible();
      const layout = await browser.evaluate(() => {
        const root = document.querySelector(".result-grid");
        const pill = [...document.querySelectorAll("button")].find((b) =>
          /\d+ figures matched/.test(b.textContent),
        );
        const caveats = [...document.querySelectorAll('article[data-surface="card"]')].find((a) =>
          a.textContent.includes("Worth knowing"),
        );
        if (!root || !pill || !caveats) return null;
        return {
          rootDisplay: getComputedStyle(root).display,
          rootWidth: Math.round(root.getBoundingClientRect().width),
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
    },
  );

  test(
    "provider filters wrap at phone width",
    { tags: ["desk", "cards"] },
    async ({ app, screen, browser }) => {
      await browser.setViewport({ width: 390, height: 844 });
      await seedTranscript({ app, browser });
      await screen.getByRole("button", "Compare all 5 options").click();

      const row = screen.getByRole("group", "Filter by provider");
      await expect(row).toBeVisible();
      const geometry = await browser.evaluate(() => {
        const el = document.querySelector('[aria-label="Filter by provider"]');
        if (!el) return null;
        const pills = [...el.querySelectorAll("button")].map((b) => b.getBoundingClientRect().y);
        return {
          scrollWidth: el.scrollWidth,
          clientWidth: el.clientWidth,
          sameRow: Math.max(...pills) - Math.min(...pills) <= 2,
        };
      });
      expect(geometry).not.toBeNull();
      expect(geometry!.sameRow).toBe(false);
      expect(geometry!.scrollWidth).toBeLessThanOrEqual(geometry!.clientWidth);

      const last = row.getByRole("button", /Discovery Health/);
      await last.click();
      await expect(last).toHaveAttribute("aria-pressed", "true");
    },
  );

  test(
    "mobile result cards keep the catch and charges on the card, full details one tap away",
    { tags: ["cards"] },
    async ({ app, screen, browser }) => {
      await browser.setViewport({ width: 390, height: 844 });
      // A captured finished turn (details + priced assistant reply) seeded into
      // tab storage, so the deck renders identically on every run with no model.
      await seedTranscript({ app, browser });
      await screen.getByRole("button", "Compare all 5 options").click();

      // One details surface: the phone footer offers View details directly —
      // no expand toggle to tap first, and no second "details" button after.
      await expect(
        screen.getByRole("button", "Show all details for Bonitas BonStart Plus"),
      ).toHaveCount(0);
      const viewDetails = screen.getByRole(
        "button",
        "View details for Bonitas BonStart Plus and shortlist",
      );
      await expect(viewDetails).toBeVisible();

      // Cover shares, provenance and the highlight stay off the phone card;
      // the sheet carries them (asserted below), the card does not.
      await expect
        .poll(() => {
          return browser.evaluate(() => {
            const el = document.querySelector("[data-deck-card] [data-card-more]");
            return el ? getComputedStyle(el).display : "absent";
          });
        })
        .toBe("none");

      // The desk rule: the catch and the structured charges lead the price at
      // every width. On a phone the catch shows whole sentences up to a budget
      // and cuts at a sentence boundary, never mid-sentence — the structured
      // charges stay visible before any tap, and the whole catch is one tap
      // away in the detail sheet.
      await expect
        .poll(() => {
          return browser.evaluate(() => {
            const card = document.querySelector("[data-deck-card]");
            // keepMoneyTogether swaps the space inside a grouped amount for a
            // non-breaking space; normalise whitespace before matching.
            return Boolean(
              card?.textContent?.replace(/\s+/g, " ").includes("non-network adds R13 230"),
            );
          });
        })
        .toBe(true);
      await expect
        .poll(() => {
          return browser.evaluate(() => {
            const btn = document.querySelector(
              'button[aria-label="See all conditions for Bonitas BonStart Plus"]',
            );
            const el = document.getElementById(btn?.getAttribute("aria-controls") ?? "");
            if (!el) return "";
            const clone = el.cloneNode(true) as HTMLElement;
            clone.querySelector("[data-catch-rest]")?.remove();
            const rest = el.querySelector("[data-catch-rest]");
            const lead = (clone.textContent ?? "").replace(/\u00a0/g, " ").trim();
            return rest && getComputedStyle(rest).display === "none" ? lead : "";
          });
        })
        .toBe("Network GP visits unlimited (authorisation after 10th) at R80 per visit.");
      await expect
        .poll(() => {
          return browser.evaluate(() => {
            const matches = [...document.querySelectorAll("[data-deck-card] dt")].filter(
              (el) => el.textContent?.trim() === "GP co-payment",
            );
            return matches.some((dt) => {
              const cs = getComputedStyle(dt);
              return (
                cs.display !== "none" &&
                cs.visibility !== "hidden" &&
                dt.getClientRects().length > 0
              );
            });
          });
        })
        .toBe(true);

      await viewDetails.click();

      await expect(screen.getByRole("dialog")).toBeVisible();
      await expect(screen.getByRole("button", /Review offer/)).toBeVisible();
      // The sheet carries the catch whole, the highlight, and the cover shares
      // the phone card withholds — Bonitas pays 89% of GP cover in the fixture.
      await expect
        .poll(() => {
          return browser.evaluate(() => {
            const dlg = document.querySelector('[role="dialog"]');
            return Boolean(dlg?.textContent?.includes("authorisation after 10th"));
          });
        })
        .toBe(true);
      await expect(
        screen.getByRole("dialog").getByText("GP cover", { exact: false }),
      ).toBeVisible();
      await expect(screen.getByRole("dialog").getByText("89%", { exact: false })).toBeVisible();
      await expect(screen.getByRole("dialog").getByText(/Strong in-hospital cover/)).toBeVisible();
    },
  );

  test(
    "the phone card catch expands in place to the whole catch",
    { tags: ["cards"] },
    async ({ app, screen, browser }) => {
      await browser.setViewport({ width: 390, height: 844 });
      await seedTranscript({ app, browser });
      await screen.getByRole("button", "Compare all 5 options").click();

      const readFull = screen.getByRole("button", "See all conditions for Bonitas BonStart Plus");
      await expect(readFull).toBeVisible();
      await screen
        .getByRole("button", "See all conditions for Bonitas BonStart Plus", { expanded: false })
        .waitFor();

      await readFull.click();

      // The control relabels itself once expanded, so query the new name.
      await expect(
        screen.getByRole("button", "Show less of the conditions for Bonitas BonStart Plus"),
      ).toHaveAttribute("aria-expanded", "true");
      await expect
        .poll(() => {
          return browser.evaluate(() => {
            const btn = document.querySelector(
              'button[aria-label="Show less of the conditions for Bonitas BonStart Plus"]',
            );
            const rest = document
              .getElementById(btn?.getAttribute("aria-controls") ?? "")
              ?.querySelector("[data-catch-rest]");
            return Boolean(
              rest &&
              getComputedStyle(rest).display !== "none" &&
              (rest.textContent ?? "")
                .replace(/\u00a0/g, " ")
                .trim()
                .endsWith("Chronic medicine from DSP only or 30% co-payment."),
            );
          });
        })
        .toBe(true);
    },
  );

  test(
    "filtering on a wide viewport glides the surviving cards into place",
    { tags: ["cards"] },
    async ({ app, screen, browser }) => {
      await browser.setViewport({ width: 1280, height: 900 });
      await seedTranscript({ app, browser });
      await screen.getByRole("button", "Compare all 5 options").click();
      await expect(screen.getByRole("group", "Filter by provider")).toBeVisible();
      // Let the card entrances settle so the recorder starts from rest.
      await browser.evaluate(
        () => new Promise<null>((resolve) => setTimeout(() => resolve(null), 800)),
      );

      // Arrange: record every deck card's position every 20ms, and pick the
      // last card's provider as the filter. The last card always has cards
      // of other providers before it, so filtering to its provider must
      // move it; a teleport would show only its start and end positions.
      const arrange = (await browser.evaluate(() => {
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
      })) as { lastKey: string; lastProvider: string; survivorCount: number };

      const escaped = arrange.lastProvider.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      await screen
        .getByRole("group", "Filter by provider")
        .getByRole("button", new RegExp(`^${escaped}`))
        .click();

      // Act settles when only the chosen provider's cards remain...
      await expect
        .poll(
          () =>
            browser.evaluate(
              () => document.querySelectorAll("[data-deck-card]").length,
            ) as Promise<number>,
        )
        .toBe(arrange.survivorCount);
      // ...plus one glide length, so the recorder sees the whole flight.
      await browser.evaluate(
        () => new Promise<null>((resolve) => setTimeout(() => resolve(null), 700)),
      );
      const samples = (await browser.evaluate(() => {
        const holder = window as unknown as {
          __layoutSamples?: Record<string, [number, number]>[];
          __layoutTimer?: number;
        };
        if (holder.__layoutTimer) window.clearInterval(holder.__layoutTimer);
        return holder.__layoutSamples ?? [];
      })) as Record<string, [number, number]>[];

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
            (pos[0] !== start[0] || pos[1] !== start[1]) &&
            (pos[0] !== end[0] || pos[1] !== end[1]),
        ),
      ).toBe(true);
    },
  );

  test("/quote redirects to the desk", { tags: ["desk"] }, async ({ app, browser }) => {
    await app.open("/quote");

    await expect(browser).toHaveURL(/\/$/);
    await expect(browser).toHaveTitle(/QuoteDesk|ClearCompare/i);
  });

  test(
    "settings switches appearance and it persists",
    { tags: ["desk"] },
    async ({ app, screen, browser }) => {
      await app.open("/");

      // Same dev-overlay badge as above: it covers the settings button here.
      await browser.evaluate(() => {
        document.querySelectorAll("nextjs-portal").forEach((el) => el.remove());
        return null;
      });
      await screen.getByRole("button", "Open settings and history").click();
      await expect(screen.getByRole("dialog")).toBeVisible();
      await expect(screen.getByRole("heading", "Your details")).toBeVisible();

      await screen.getByRole("radio", "Dark").click();
      await expect
        .poll(() => browser.evaluate(() => document.documentElement.dataset.theme ?? null))
        .toBe("dark");

      await app.open("/");

      await expect
        .poll(() => browser.evaluate(() => document.documentElement.dataset.theme ?? null))
        .toBe("dark");
    },
  );

  test(
    "saved quotes compare side by side, differences only by default",
    { tags: ["saved"] },
    async ({ app, screen, browser }) => {
      await app.open("/");
      const now = Date.now();
      await browser.evaluate(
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
      await app.open("/");

      await screen.getByRole("button", /Compare 3 saved/).click();
      await expect(screen.getByRole("heading", "Saved quotes")).toBeVisible();

      const tableText = () =>
        browser.evaluate(
          () => document.querySelector("table")?.textContent?.replace(/\s+/g, " ") ?? "",
        );
      await expect.poll(tableText).toContain("Monthly");
      await expect.poll(tableText).toContain("R4 119");

      const toggle = screen.getByRole("button", "Differences only");
      // Differences-only is the shared first-visit default on both compare
      // surfaces, so the identical risk row starts filtered out.
      await expect.poll(async () => toggle.getAttribute("aria-pressed")).toBe("true");
      await expect.poll(tableText).not.toContain("Expected out-of-pocket");
      await toggle.click();

      await expect(toggle).toHaveAttribute("aria-pressed", "false");
      // Turning it off shows the identical risk row (R900 everywhere) again.
      await expect.poll(tableText).toContain("Expected out-of-pocket");
      await expect.poll(tableText).toContain("Monthly");
    },
  );

  test(
    "a saved check fills the follow-up box from the menu above it",
    { tags: ["saved", "followup"] },
    async ({ app, screen, browser }) => {
      await seedTranscript({ app, browser });
      await seedSavedChecks(
        { app, browser },
        {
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
        },
      );

      await screen.getByRole("button", "Composer options").click();
      await screen.getByRole("button", "Saved checks").click();
      await expect(screen.getByRole("menuitem", /Medical aid for a year/)).toBeVisible();
      await screen.getByRole("menuitem", /Medical aid for a year/).click();

      // The kept intent lands in the box for editing; nothing sends, and the
      // reopen is remembered on this device.
      const field = screen.getByLabel("Ask a follow-up");
      await expect(field).toBeVisible();
      await expect(field).toHaveValue(
        "Price medical aid over twelve months for 2 adults and 2 children.",
      );
      await expect
        .poll(() =>
          browser.evaluate(() => {
            const raw = localStorage.getItem("truequote.checks");
            return raw ? (JSON.parse(raw) as { invoked: unknown }).invoked === true : false;
          }),
        )
        .toBe(true);
    },
  );

  test(
    "removing a saved check from the menu clears it on this device",
    { tags: ["saved", "followup"] },
    async ({ app, screen, browser }) => {
      await seedTranscript({ app, browser });
      await seedSavedChecks(
        { app, browser },
        {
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
        },
      );

      await screen.getByRole("button", "Composer options").click();
      await screen.getByRole("button", "Saved checks").click();
      await expect(screen.getByRole("menuitem", /Medical aid for a year/)).toBeVisible();
      await screen.getByRole("button", "Remove Medical aid for a year").click();

      await expect(screen.getByText(/No saved checks yet/)).toBeVisible();
      await expect
        .poll(() =>
          browser.evaluate(() => {
            const raw = localStorage.getItem("truequote.checks");
            if (!raw) return 0;
            return (JSON.parse(raw) as { checks: unknown[] }).checks.length;
          }),
        )
        .toBe(0);
    },
  );

  test(
    "saved checks open from the entry screen composer",
    { tags: ["saved", "desk"] },
    async ({ app, screen, browser }) => {
      await app.open("/");
      await browser.evaluate(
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
      await app.open("/");

      await expect(screen.getByRole("heading", "What are you comparing?")).toBeVisible();

      await screen.getByRole("button", "Composer options").click();
      await screen.getByRole("button", "Saved checks").click();
      await expect(screen.getByRole("menuitem", /Medical aid for a year/)).toBeVisible();
      await screen.getByRole("menuitem", /Medical aid for a year/).click();

      await expect(screen.getByLabel("What are you comparing?")).toHaveValue(
        "Price medical aid over twelve months for 2 adults and 2 children.",
      );
    },
  );

  test("a household correction keeps the composer draft on cancel", async ({
    app,
    browser,
    screen,
  }) => {
    await browser.setViewport({ width: 360, height: 800 });
    await seedTranscript({ app, browser });
    const composer = screen.getByLabel("Ask a follow-up");
    await composer.fill("Check the network later");
    // The assumption chips live in the "Inputs used" disclosure (Ack card
    // grammar), so open it before reaching an edit affordance — the same
    // sequence the Playwright decision suite uses.
    await screen.getByRole("button", "Inputs used").click();
    await screen.getByRole("button", "Edit 2 adults").click();
    await expect(screen.getByRole("button", "Compare again")).toBeVisible();
    await screen.getByRole("button", "Cancel").click();
    await expect(composer).toHaveValue("Check the network later");
    await expect
      .poll(() => browser.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? ""))
      .toBe("Edit 2 adults");
  });
});

test("draft editor changes a term without submitting", async ({ app, screen }) => {
  await app.open("/");
  const box = screen.getByLabel("What are you comparing?");
  await box.fill("A personal loan for 36 months");
  await screen.getByRole("button", "36 months").click();
  await screen.getByLabel("Term").fill("39");
  await screen.getByRole("button", "Apply").click();
  await expect(box).toHaveValue("A personal loan for 39 months");
});

test("entry has no horizontal overflow across mobile and desktop widths", async ({
  app,
  browser,
  screen,
}) => {
  await app.open("/");
  await screen.getByLabel("What are you comparing?").fill("Keep this draft");
  for (const width of [320, 360, 390, 768, 1440]) {
    await browser.setViewport({ width, height: 800 });
    const overflow = await browser.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
    await expect(screen.getByLabel("What are you comparing?")).toHaveValue("Keep this draft");
  }
});

describe("new chat suggestions", { tags: ["desk"] }, () => {
  async function openSuggestions({ app, browser }: Pick<WebFixtures, "app" | "browser">) {
    await app.open("/");
    await expect
      .poll(() =>
        browser.evaluate(
          () =>
            performance.getEntriesByName("quotedesk.editable").length > 0 &&
            !document.querySelector(".launch-mark"),
        ),
      )
      .toBe(true);
  }

  type SuggestionSamples = {
    leaving: number[];
    entering: number[];
    leavingPointerEventsNone: boolean;
    transforms: string[];
    opacities: string[];
  };

  /**
   * Arms a click collector before a real Next click, so the frames of the
   * outgoing and incoming sets can be inspected without racing the action.
   */
  async function installSampler({ browser }: Pick<WebFixtures, "browser">) {
    await browser.evaluate(() => {
      const stage = document.querySelector("[data-suggestion-set]")?.parentElement;
      const next = document.querySelector<HTMLButtonElement>(
        'button[aria-label="Next suggestions"]',
      );
      if (!stage || !next) throw new Error("Suggestion stage missing");
      const samples = {
        leaving: [] as number[],
        entering: [] as number[],
        leavingPointerEventsNone: false,
        transforms: [] as string[],
        opacities: [] as string[],
      };
      (window as unknown as { __suggestionSamples?: typeof samples }).__suggestionSamples = samples;
      next.addEventListener(
        "click",
        () => {
          const start = performance.now();
          const tick = () => {
            for (const set of stage.querySelectorAll<HTMLElement>("[data-suggestion-set]")) {
              const style = getComputedStyle(set);
              samples.transforms.push(style.transform);
              samples.opacities.push(style.opacity);
              const y = new DOMMatrixReadOnly(style.transform).m42;
              const id = set.getAttribute("data-suggestion-set");
              if (id === "cover-and-car") {
                samples.leaving.push(Math.round(y));
                if (style.pointerEvents === "none") samples.leavingPointerEventsNone = true;
              }
              if (id === "borrowing") samples.entering.push(Math.round(y));
            }
            if (performance.now() - start < 700) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        },
        { once: true, capture: true },
      );
      return null;
    });
  }

  async function readSamples({ browser }: Pick<WebFixtures, "browser">) {
    return browser.evaluate(
      () =>
        (window as unknown as { __suggestionSamples?: SuggestionSamples }).__suggestionSamples ??
        null,
    );
  }

  const COMPOSER = "What are you comparing?";
  const MEDICAL_PROMPT = "Compare medical aid for 2 adults and 2 children in Gauteng.";
  const CAR_PROMPT = "Compare car cover for a car worth R250\u00a0000.";

  test("Enter on a focused suggestion pill fills the composer instead of sending", async ({
    app,
    browser,
    screen,
  }) => {
    await browser.setViewport({ width: 390, height: 844 });
    await openSuggestions({ app, browser });

    const pill = screen.getByRole("button", "Medical aid");
    await pill.focus();
    await pill.press("Enter");

    await expect(screen.getByLabel(COMPOSER)).toHaveValue(MEDICAL_PROMPT);
    await expect(screen.getByLabel(COMPOSER)).toBeFocused();
    await expect(screen.getByRole("heading", "What are you comparing?")).toBeVisible();
  });

  test("Space on the Next control advances the suggestion set from the keyboard", async ({
    app,
    browser,
    screen,
  }) => {
    await browser.setViewport({ width: 390, height: 844 });
    await openSuggestions({ app, browser });

    const next = screen.getByRole("button", "Next suggestions");
    await next.focus();
    await next.press("Space");

    await expect(screen.getByRole("button", "Personal loan")).toBeVisible();
    await expect(screen.getByRole("button", "Credit card")).toBeVisible();
    await expect(screen.getByRole("button", "Medical aid")).toHaveCount(0);
  });

  test("Enter on Pause stops rotation and keeps focus for Resume", async ({
    app,
    browser,
    screen,
  }) => {
    await browser.setViewport({ width: 390, height: 844 });
    await openSuggestions({ app, browser });

    const pause = screen.getByRole("button", "Pause suggestions");
    await pause.focus();
    await pause.press("Enter");

    await expect(screen.getByRole("button", "Resume suggestions")).toBeVisible();
    await expect(screen.getByRole("button", "Resume suggestions")).toBeFocused();
    await expect
      .poll(() =>
        browser.evaluate(
          () =>
            document.querySelector("[data-new-chat-suggestions]")?.getAttribute("data-paused") ??
            null,
        ),
      )
      .toBe("true");
  });

  test("Space on Resume restarts the pause control without keeping the cycle paused", async ({
    app,
    browser,
    screen,
  }) => {
    await browser.setViewport({ width: 390, height: 844 });
    await openSuggestions({ app, browser });
    const pause = screen.getByRole("button", "Pause suggestions");
    await pause.focus();
    await pause.press("Enter");
    const resume = screen.getByRole("button", "Resume suggestions");
    await resume.waitFor();

    await resume.focus();
    await resume.press("Space");

    await expect(screen.getByRole("button", "Pause suggestions")).toBeVisible();
    await expect(screen.getByRole("button", "Pause suggestions")).toBeFocused();
    await expect
      .poll(() =>
        browser.evaluate(
          () =>
            document.querySelector("[data-new-chat-suggestions]")?.getAttribute("data-paused") ??
            null,
        ),
      )
      .toBeNull();
  });

  test("a touch tap on a suggestion pill fills the composer", async ({ app, browser, screen }) => {
    await browser.setViewport({ width: 390, height: 844 });
    await openSuggestions({ app, browser });

    await screen.getByRole("button", "Car cover").tap();

    await expect(screen.getByLabel(COMPOSER)).toHaveValue(CAR_PROMPT);
    await expect(screen.getByLabel(COMPOSER)).toBeFocused();
  });

  test("a cancelled touch press does not choose a suggestion", async ({ app, browser, screen }) => {
    await browser.setViewport({ width: 390, height: 844 });
    await openSuggestions({ app, browser });

    await browser.evaluate(() => {
      const pill = [...document.querySelectorAll("[data-suggestion-set] button")].find(
        (el) => el.textContent?.trim() === "Medical aid",
      );
      if (!pill) throw new Error("Medical aid suggestion pill missing");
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

    await expect(screen.getByLabel(COMPOSER)).toHaveValue("");
    await expect
      .poll(() =>
        browser.evaluate(
          () =>
            document.querySelector("[data-new-chat-suggestions]")?.getAttribute("data-paused") ??
            null,
        ),
      )
      .toBeNull();
  });

  test("the outgoing pair fades down and the incoming pair fades down into place", async ({
    app,
    browser,
    screen,
  }) => {
    await browser.setViewport({ width: 390, height: 844 });
    await openSuggestions({ app, browser });
    await installSampler({ browser });

    await screen.getByRole("button", "Next suggestions").click();
    await screen.getByRole("button", "Personal loan").waitFor();
    const motion = await readSamples({ browser });

    await expect(screen.getByRole("button", "Personal loan")).toBeVisible();
    expect(motion).not.toBeNull();
    expect(motion?.leaving).toContain(0);
    expect(motion?.leaving.some((y) => y > 0 && y <= 14)).toBe(true);
    expect(motion?.entering.some((y) => y < 0 && y >= -14)).toBe(true);
    expect(motion?.leavingPointerEventsNone).toBe(true);
  });

  test("reduced motion swaps suggestion sets without vertical travel", async ({
    app,
    browser,
    screen,
  }) => {
    await browser.emulateMedia({ reducedMotion: "reduce" });
    await openSuggestions({ app, browser });
    await installSampler({ browser });

    await screen.getByRole("button", "Next suggestions").click();
    await screen.getByRole("button", "Personal loan").waitFor();
    const samples = await readSamples({ browser });

    await expect(screen.getByRole("button", "Personal loan")).toBeVisible();
    expect(samples).not.toBeNull();
    expect(samples?.transforms.length).toBeGreaterThan(1);
    expect(samples?.transforms.every((transform) => transform === "none")).toBe(true);
    expect(samples?.opacities.length).toBeGreaterThan(1);
  });

  test("idle suggestions advance on the automatic timer", async ({ app, browser, screen }) => {
    await browser.setViewport({ width: 390, height: 844 });
    await openSuggestions({ app, browser });

    await expect(screen.getByRole("button", "Personal loan")).toBeVisible({ timeout: 9_000 });
    await expect(screen.getByRole("button", "Medical aid")).toHaveCount(0);
  });

  test("suggestion cycling keeps the composer at a fixed position on a small phone", async ({
    app,
    browser,
    screen,
  }) => {
    await browser.setViewport({ width: 320, height: 800 });
    await openSuggestions({ app, browser });
    await screen.getByRole("group", "Suggested prompts").waitFor();
    await browser.evaluate(async () => {
      await document.fonts.ready;
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return null;
    });

    const readLayout = () =>
      browser.evaluate(() => {
        const composer = document.querySelector(".welcome-composer");
        const stage = document.querySelector("[data-suggestion-set]")?.parentElement;
        if (!composer || !stage) throw new Error("Composer or suggestion stage missing");
        const composerTop = Math.round(composer.getBoundingClientRect().top);
        const stageTop = Math.round(stage.getBoundingClientRect().top);
        return {
          composerTop,
          stageHeight: Math.round(stage.getBoundingClientRect().height),
          gap: composerTop - stageTop,
          pillHeights: [...document.querySelectorAll("[data-suggestion-set] button")].map((pill) =>
            Math.round(pill.getBoundingClientRect().height),
          ),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });

    const first = await readLayout();
    await screen.getByRole("button", "Next suggestions").click();
    await screen.getByRole("button", "Personal loan").waitFor();
    const second = await readLayout();
    await screen.getByRole("button", "Next suggestions").click();
    await screen.getByRole("button", "Hospital plan").waitFor();
    const third = await readLayout();

    await expect(screen.getByRole("button", "Hospital plan")).toBeVisible();
    const reads = [first, second, third];
    const heights = reads.flatMap((read) => read.pillHeights);
    expect(heights.length).toBe(6);
    expect(heights.every((height) => height >= 44)).toBe(true);
    // Cycling must never change the stage height or the gap down to the
    // composer; the composer itself feeds no scroll jump.
    expect(reads.map((read) => read.stageHeight)).toEqual([
      first.stageHeight,
      first.stageHeight,
      first.stageHeight,
    ]);
    expect(
      Math.max(...reads.map((read) => read.gap)) - Math.min(...reads.map((read) => read.gap)),
    ).toBeLessThanOrEqual(1);
    expect(second.composerTop).toBeGreaterThan(0);
    expect(Math.abs(third.composerTop - second.composerTop)).toBeLessThanOrEqual(1);
    expect(Math.max(...reads.map((read) => read.overflow))).toBe(0);
  });
});
