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

    // First visit: the fullscreen opening setup covers the desk.
    await expect(screen.getByRole("heading", "What are you comparing today?")).toBeVisible();

    await screen.getByRole("button", "Close setup").click();

    await expect(screen.getByRole("heading", "A smarter way to compare.")).toBeVisible();
    await expect(screen.getByLabel("Describe what you need to compare")).toBeVisible();
    await expect(screen.getByRole("group", "Example comparisons")).toBeVisible();
    await expect(screen.getByRole("button", "Send request")).toBeDisabled();
  });

  test(
    "an example chip fills the composer instead of sending",
    { tags: ["desk"] },
    async ({ app, screen }) => {
      await app.open("/");

      // Skipping the first-visit setup brings the example rows back.
      await screen.getByRole("button", /Skip to free-text prompt/).click();
      await expect(screen.getByRole("group", "Example comparisons")).toBeVisible();

      await screen.getByRole("button", /Fill the composer with: Compare medical aid/).click();

      // The full worked prompt lands in the composer for editing; nothing is sent.
      await expect(screen.getByLabel("Describe what you need to compare")).toHaveValue(/Gauteng/);
      await expect(screen.getByRole("button", "Send request")).toBeEnabled();
      await expect(screen.getByRole("heading", "A smarter way to compare.")).toBeVisible();
    },
  );

  test(
    "onboarding calibrates medical aid and runs the comparison",
    { tags: ["desk"] },
    async ({ app, screen, browser }) => {
      await app.open("/");

      await screen.getByRole("button", /Medical aid/).click();
      await screen.getByRole("button", "Continue").click();
      await expect(screen.getByRole("heading", "Dial in the baseline")).toBeVisible();

      await screen.getByRole("button", "Increase adults").click();
      await screen.getByRole("button", "Zero hospital co-payment").click();
      await screen.getByRole("button", "Continue").click();
      await expect(screen.getByRole("heading", "Which catch matters most to you?")).toBeVisible();

      await screen.getByRole("button", "Network hospital restrictions").click();
      await screen.getByRole("button", "Show side-by-side quotes").click();

      // Completion gets its beat, then the comparison lands.
      await expect(screen.getByRole("heading", "You’re set")).toBeVisible();

      // Finishing runs the comparison straight away: the built prompt is the
      // sent turn, and the calibration rides in the URL.
      await expect(browser).toHaveURL(/category=medical&adults=3&children=2/);
      await expect(
        screen.getByText(/Compare medical aid for 3 adults and 2 children/),
      ).toBeVisible();
      await expect(screen.getByText(/zero hospital co-payment/)).toBeVisible();
      await expect(screen.getByText(/network hospital restrictions/)).toBeVisible();
      await expect(screen.getByRole("heading", "What are you comparing today?")).toHaveCount(0);

      // Done on this device: a reload without the URL snapshot keeps it closed.
      await app.open("/");
      await expect(screen.getByRole("heading", "What are you comparing today?")).toHaveCount(0);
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
      await screen.getByRole("button", "Open settings").click();
      await expect(screen.getByRole("heading", "Getting started")).toBeVisible();
      await screen.getByRole("button", /Replay getting started/).click();

      // Pre-filled from the saved calibration: car is already chosen.
      await expect(screen.getByRole("heading", "What are you comparing today?")).toBeVisible();
      await screen.getByRole("button", "Continue").click();
      await expect(screen.getByRole("button", /R400\s000/)).toHaveAttribute("aria-pressed", "true");

      // Closing mid-replay discards the draft; the stored calibration stays.
      await screen.getByRole("button", "Close setup").click();
      await expect(screen.getByRole("heading", "Dial in the baseline")).toHaveCount(0);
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

  test("typing an intent enables sending", { tags: ["desk"] }, async ({ app, screen }) => {
    await app.open("/");

    await screen.getByRole("button", "Close setup").click();

    // Real keystrokes, not fill(): fill() sets the value directly and fires no
    // key events, so it would not prove the composer reacts to typing.
    await screen
      .getByLabel("Describe what you need to compare")
      .pressSequentially("Compare medical aid for my family.");

    await expect(screen.getByRole("button", "Send request")).toBeEnabled();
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

    // The fullscreen setup is the first thing a phone visitor meets.
    await expect(screen.getByRole("heading", "What are you comparing today?")).toBeVisible();
    // The dev overlay badge parks over the header corner at phone widths.
    await browser.evaluate(() => {
      document.querySelectorAll("nextjs-portal").forEach((el) => el.remove());
      return null;
    });
    await screen.getByRole("button", "Close setup").click();

    await expect(screen.getByRole("heading", "A smarter way to compare.")).toBeVisible();
    await expect(screen.getByLabel("Describe what you need to compare")).toBeVisible();
  });

  test(
    "the docked follow-up pill is the field itself and keeps focus on a phone",
    { tags: ["followup", "cards"] },
    async ({ app, screen, browser }) => {
      await browser.setViewport({ width: 390, height: 844 });
      await seedTranscript({ app, browser });

      // Scrolling down the results collapses the docked bar to its pill. The
      // pill must be the textarea itself, already in the document: a real
      // phone only raises its keyboard for a tap on an existing editable
      // element, never for a field mounted after the tap and focused by script.
      // An instant jump, like the end of a touch fling: the page's smooth
      // scroll-behaviour would otherwise smear the delta under the bar's
      // collapse threshold.
      const field = screen.getByLabel("Ask a follow-up");
      await expect(field).toBeVisible();
      await expect(screen.getByRole("button", "Send request")).toBeVisible();
      await browser.evaluate(() => {
        window.scrollTo({ top: 600, behavior: "instant" });
        return null;
      });
      await expect(field).toHaveAttribute("placeholder", "Ask a follow-up");
      await expect(screen.getByRole("button", "Send request")).toHaveCount(0);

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
      await expect(field).toHaveAttribute("placeholder", "Ask a follow-up…");
      await expect(screen.getByRole("button", "Send request")).toBeVisible();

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
      await expect(screen.getByRole("button", "Send request")).toBeVisible();

      await field.pressSequentially("What if the excess is lower?");

      await expect(screen.getByRole("button", "Send request")).toBeEnabled();
    },
  );

  test(
    "the follow-up starts collapsed at compact phone width",
    { tags: ["followup", "cards"] },
    async ({ app, screen, browser }) => {
      await browser.setViewport({ width: 320, height: 568 });
      await seedTranscript({ app, browser });

      const field = screen.getByLabel("Ask a follow-up");
      await expect(field).toBeVisible();
      await expect(field).toHaveAttribute("placeholder", "Ask a follow-up");

      // Same dev-overlay badge as above: it covers the bottom corner here.
      await browser.evaluate(() => {
        document.querySelectorAll("nextjs-portal").forEach((el) => el.remove());
        return null;
      });
      await field.click();

      await expect(field).toBeFocused();
      await expect(field).toHaveAttribute("placeholder", "Ask a follow-up…");
      await expect(screen.getByRole("button", "Send request")).toBeVisible();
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
              'button[aria-label="Read full catch for Bonitas BonStart Plus"]',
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
      await expect(screen.getByRole("button", /Shortlist quote/)).toBeVisible();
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

      const readFull = screen.getByRole("button", "Read full catch for Bonitas BonStart Plus");
      await expect(readFull).toBeVisible();
      await screen
        .getByRole("button", "Read full catch for Bonitas BonStart Plus", { expanded: false })
        .waitFor();

      await readFull.click();

      // The control relabels itself once expanded, so query the new name.
      await expect(
        screen.getByRole("button", "Show less of the catch for Bonitas BonStart Plus"),
      ).toHaveAttribute("aria-expanded", "true");
      await expect
        .poll(() => {
          return browser.evaluate(() => {
            const btn = document.querySelector(
              'button[aria-label="Show less of the catch for Bonitas BonStart Plus"]',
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

      await screen.getByRole("button", "Close setup").click();

      // Same dev-overlay badge as above: it covers the settings button here.
      await browser.evaluate(() => {
        document.querySelectorAll("nextjs-portal").forEach((el) => el.remove());
        return null;
      });
      await screen.getByRole("button", "Open settings").click();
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
    "saved quotes compare side by side, differences only on request",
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

      await screen.getByRole("button", "Close setup").click();
      await screen.getByRole("button", /Compare 3 saved/).click();
      await expect(screen.getByRole("heading", "Saved quotes")).toBeVisible();

      const tableText = () =>
        browser.evaluate(
          () => document.querySelector("table")?.textContent?.replace(/\s+/g, " ") ?? "",
        );
      await expect.poll(tableText).toContain("Monthly");
      await expect.poll(tableText).toContain("R4 119");

      const toggle = screen.getByRole("button", "Differences only");
      await expect.poll(async () => toggle.getAttribute("aria-pressed")).toBe("false");
      await toggle.click();

      await expect(toggle).toHaveAttribute("aria-pressed", "true");
      // The identical risk row (R900 everywhere) is filtered out of the matrix.
      await expect.poll(tableText).not.toContain("Expected out-of-pocket");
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

      await screen.getByRole("button", "Close setup").click();
      await expect(screen.getByRole("heading", "A smarter way to compare.")).toBeVisible();

      await screen.getByRole("button", "Saved checks").click();
      await expect(screen.getByRole("menuitem", /Medical aid for a year/)).toBeVisible();
      await screen.getByRole("menuitem", /Medical aid for a year/).click();

      await expect(screen.getByLabel("Describe what you need to compare")).toHaveValue(
        "Price medical aid over twelve months for 2 adults and 2 children.",
      );
    },
  );

  test(
    "the third priced comparison of a shape offers to save it as a check",
    { tags: ["saved", "cards"] },
    async ({ app, screen, browser }) => {
      await seedTranscript({ app, browser });
      const now = Date.now();
      await seedSavedChecks(
        { app, browser },
        {
          records: {
            "medical-year:2:2": {
              key: "medical-year:2:2",
              category: "medical",
              label: "Medical aid for a year",
              detail: "2 adults · 2 children",
              fillText: "Price medical aid over twelve months for 2 adults and 2 children.",
              count: 2,
              lastSeenAt: now,
              countedTurnIds: ["seed-a", "seed-b"],
              dismissedAt: null,
            },
          },
          checks: [],
          invoked: false,
        },
      );

      // The seeded turn is the third of its shape: the offer appears beneath
      // the receipt, and saving keeps it on this device for the menu above.
      await expect(screen.getByText("Save this as a check?")).toBeVisible();
      await screen.getByRole("button", "Save check").click();

      await expect(screen.getByRole("button", "Undo")).toBeVisible();
      await expect
        .poll(() =>
          browser.evaluate(() => {
            const raw = localStorage.getItem("truequote.checks");
            if (!raw) return "";
            const parsed = JSON.parse(raw) as { checks: { key: string }[] };
            return parsed.checks[0]?.key ?? "";
          }),
        )
        .toBe("medical-year:2:2");
    },
  );
});
