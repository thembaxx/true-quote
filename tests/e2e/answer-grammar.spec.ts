import { test, expect, type Page } from "@playwright/test";
import { searchCreditCards, searchCreditCard } from "../../src/lib/engine/credit-card";
import { searchInsurance } from "../../src/lib/engine/insurance";
import { searchCredit } from "../../src/lib/engine/credit";
import { searchHomeLoan } from "../../src/lib/engine/home-loan";
import { formatZar } from "../../src/lib/engine/money";
import fixture from "../fixtures/medical-transcript.json";
import { openReady } from "./open-ready";
import { settledBox } from "./settle";

async function openReply(page: Page, messages: unknown = fixture.messages) {
  await page.route("**/api/generate-ui/resume**", (r) => r.fulfill({ status: 204 }));
  await page.addInitScript(
    ({ chatId, messages }) => {
      sessionStorage.setItem("truequote.chat", chatId);
      sessionStorage.setItem("truequote.messages." + chatId, JSON.stringify(messages));
    },
    { chatId: fixture.chatId, messages },
  );
  await page.goto("/app");
  await openReady(page);
  await page.locator("[data-catch-block]").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

test.describe("Answer grammar", () => {
  // Keep fixture traffic under Playwright routing, including WebKit POSTs.
  test.use({ reducedMotion: "reduce", serviceWorkers: "block" });
  test("keeps the catch readable at double text size on narrow screens", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await openReply(page);
    await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
    await expect(page.locator(".conversation-dock")).toHaveCSS("position", "static");
    const warning = page.locator("[data-catch-block]").first();
    await expect(warning).toContainText("Network GP visits unlimited");
    const bounds = await warning.evaluate((el) => ({
      bottom: el.getBoundingClientRect().bottom,
      amount: document.querySelector("[data-inline-figure]")!.getBoundingClientRect().top,
      overflow: document.documentElement.scrollWidth - innerWidth,
    }));
    expect(bounds.bottom).toBeLessThanOrEqual(bounds.amount);
    expect(bounds.overflow).toBeLessThanOrEqual(1);
  });

  test("breaks annual GP costs into premiums and visits in dark mode", async ({ page }, info) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => localStorage.setItem("truequote.theme", "dark"));
    await openReply(page);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.screenshot({
      path: info.outputPath("reply.png"),
      animations: "disabled",
      scale: "css",
    });
    await page.getByText("Estimate a year of costs", { exact: true }).click();
    const panel = page.locator("[data-inline-adjustment]");
    const split = panel.getByRole("button", { name: "Separate premiums and GP costs" });
    await split.evaluate((el) => el.scrollIntoView({ behavior: "instant", block: "center" }));
    const top = (await split.boundingBox())!.y;
    await split.click();
    const collapse = panel.getByRole("button", { name: "Hide cost breakdown" });
    expect(Math.abs((await collapse.boundingBox())!.y - top)).toBeLessThan(2);
    // The annual visit count is a stepper now; enter 6 directly.
    const visits = panel.getByLabel("GP visits per year");
    await visits.fill("6");
    await visits.blur();
    await expect(panel.getByText("Premiums", { exact: true })).toHaveCount(2);
    await panel.evaluate((node) => node.scrollIntoView({ block: "center" }));
    await page.screenshot({
      path: info.outputPath("split.png"),
      animations: "disabled",
      scale: "css",
    });
  });
  for (const [width, height] of [
    [320, 720],
    [360, 780],
    [390, 844],
    [430, 932],
    [1280, 900],
  ]) {
    test.describe(width + "px", () => {
      test.use({ viewport: { width, height } });
      test.beforeEach(async ({ page }) => openReply(page));
      test("keeps the answer above the composer", async ({ page }) => {
        const reply = page.locator('[data-surface="reply"]');
        const primary = reply.locator("[data-primary-action]");
        await expect(primary).toHaveAttribute("aria-expanded", "false");
        await expect(page.locator("[data-answer-comparison]")).toHaveCount(0);
        await expect(
          reply.locator("[data-catch-block]").getByText(/Network GP visits unlimited/),
        ).toBeVisible();
        await expect(
          page
            .locator("[data-gp-pair]")
            .getByText(/Network GP visits unlimited/)
            .filter({ visible: true }),
        ).toHaveCount(0);
        await expect(reply.locator("[data-inline-adjustment] [data-gp-breakdown] dt")).toHaveText([
          "Bonitas · BonStart Plus",
          "Medihelp · MedMove",
        ]);
        await expect(reply.locator("[data-inline-figure] .figure")).toHaveCSS(
          "font-size",
          width >= 768 ? "32px" : "28px",
        );
        const m = await reply.evaluate((el) => {
          const rect = (s: string) => el.querySelector(s)!.getBoundingClientRect();
          const field = document.querySelector<HTMLTextAreaElement>(
            "textarea[data-composer-field]",
          )!;
          // WebKit counts a wrapped placeholder in scrollHeight; the draft is
          // what must fit, so measure the field with the placeholder blanked.
          const placeholder = field.placeholder;
          field.placeholder = "";
          const fieldOverflow = field.scrollHeight - field.clientHeight;
          field.placeholder = placeholder;
          const button = rect("[data-primary-action]");
          const style = getComputedStyle(el);
          return {
            height: document.documentElement.scrollHeight,
            overflow: document.documentElement.scrollWidth - innerWidth,
            wide: [el, ...el.querySelectorAll("*")]
              .filter((e) => e.clientWidth > 1 && e.scrollWidth > e.clientWidth + 1)
              .map((e) => e.tagName),
            gap: field.closest("form")!.getBoundingClientRect().top - button.bottom,
            field: fieldOverflow,
            catchHeight: rect("[data-catch-block]").height,
            bottom: button.bottom,
            composerTop: field.closest("form")!.getBoundingClientRect().top,
            primaryHeight: button.height,
            unused: el.clientWidth - 2 * parseFloat(style.paddingLeft) - button.width,
          };
        });
        expect(m.wide).toEqual([]);
        expect(m.overflow).toBe(0);
        expect(m.field).toBeLessThanOrEqual(1);
        await primary.scrollIntoViewIfNeeded();
        await expect(primary).toBeVisible();
        await expect(reply.locator("[data-secondary-action]")).toHaveCount(0);
        expect(m.primaryHeight).toBeGreaterThanOrEqual(48);
        if (width < 768) expect(m.unused).toBeLessThanOrEqual(1);
        if (width === 390) {
          const catchBox = await reply.locator("[data-catch-block]").boundingBox();
          const priceBox = await reply.locator("[data-inline-figure]").boundingBox();
          expect(catchBox!.y + catchBox!.height).toBeLessThan(priceBox!.y);
          await primary.evaluate((node) =>
            node.scrollIntoView({ block: "center", behavior: "instant" }),
          );
          const dock = await page.locator(".conversation-dock").boundingBox();
          const action = await primary.boundingBox();
          expect(action!.y + action!.height).toBeLessThanOrEqual(dock!.y);
        }
        if (width === 390) expect(m.height).toBeLessThanOrEqual(1688);
      });
      test("opens five keyboard-accessible offers", async ({ page }) => {
        const primary = page.locator("[data-primary-action]");
        await primary.click();
        const deck = page.locator("[data-answer-comparison]");
        await expect(deck).toBeFocused();
        await expect(primary).toHaveText("Hide full comparison");
        await expect(primary).toHaveAttribute("aria-expanded", "true");
        await expect(deck.locator("[data-deck-card]")).toHaveCount(5);
        if (width < 768) await expect(deck.locator("[data-mobile-deck-card]")).toHaveCount(0);
        expect(
          await deck.evaluate((el) =>
            Math.max(
              document.documentElement.scrollWidth - innerWidth,
              el.scrollWidth - el.clientWidth,
            ),
          ),
        ).toBe(0);
        if (width < 768)
          expect(
            await deck
              .locator("[data-deck-card]")
              .evaluateAll((cards) =>
                cards.every(
                  (card, i) =>
                    !i ||
                    card.getBoundingClientRect().top >=
                      cards[i - 1].getBoundingClientRect().bottom - 1,
                ),
              ),
          ).toBe(true);
      });
      test("closes the full comparison", async ({ page }) => {
        await page.locator("[data-primary-action]").click();
        await page.locator("[data-answer-comparison] [data-deck-card]").first().waitFor();
        await page.getByRole("button", { name: "Hide full comparison" }).click();
        await expect(page.locator("[data-answer-comparison]")).toHaveCount(0);
        await expect(page.locator("[data-primary-action]")).toHaveAttribute(
          "aria-expanded",
          "false",
        );
      });
      test("changes the annual view without clipping", async ({ page }) => {
        await page.getByText("Estimate a year of costs", { exact: true }).click();
        const annual = page.getByRole("radio", { name: "Annual", exact: true });
        await annual.evaluate((el) => el.scrollIntoView({ block: "center" }));
        const before = (await annual.boundingBox())!.y;
        await annual.click();
        await expect(annual).toBeFocused();
        await expect
          .poll(async () => Math.abs((await annual.boundingBox())!.y - before))
          .toBeLessThan(2);
        const hero = page.locator("[data-inline-figure]");
        await expect(hero).toContainText(/75\s?318/);
        await expect(hero).toContainText("/ year");
        await expect(page.getByText(/R906 expected care/)).toBeVisible();
        expect(await hero.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
      });
      test("copies both offers or exposes the manual summary", async ({ page }) => {
        await page.locator("[data-primary-action]").click();
        await page.locator("[data-secondary-action]").click();
        const pair = page.getByRole("region", { name: "Compare two offers" });
        await pair.getByRole("button", { name: "Copy full summary" }).click();
        await expect(
          pair.getByText("Summary copied").or(pair.getByLabel("Select and copy summary")),
        ).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(
          0,
        );
      });
    });
  }
  test("jumps to the requested plan with its conditions in view", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openReply(page);
    await page.getByRole("button", { name: "Compare annual costs for 5 plans" }).click();
    const summary = page.locator("[data-price-summary]");
    await expect(summary).toContainText("5 annual prices");
    await expect(summary).toContainText("Includes premiums and estimated out-of-pocket care.");
    const firstCard = page.locator("[data-deck-card]").first();
    await expect(firstCard.getByText("Annual premiums", { exact: true })).toBeVisible();
    await expect(
      firstCard.getByText("Estimated out-of-pocket care", { exact: true }),
    ).toBeVisible();
    const jump = page.getByRole("button", { name: "Jump to plan" });
    const plan = "Discovery Health Essential Smart";
    const heading = page.getByRole("heading", { name: plan });

    await jump.click();
    await page.getByRole("button", { name: plan, exact: true }).press("Enter");

    await expect(jump).toHaveAttribute("aria-expanded", "false");
    await expect(heading).toBeFocused();
    await expect(heading).toBeInViewport({ ratio: 1 });
    await expect(
      page
        .locator("[data-deck-card]")
        .filter({ has: heading })
        .getByText("The catch", { exact: true }),
    ).toBeInViewport({ ratio: 1 });
    expect(
      await heading.evaluate((node) => node.getBoundingClientRect().top),
    ).toBeGreaterThanOrEqual(64);
  });

  test("keeps the current cost row in place when swapping the pinned plan", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openReply(page);
    await page.locator("[data-primary-action]").click();
    await page.getByRole("button", { name: "Side by side", exact: true }).click();
    const pair = page.getByRole("region", { name: "Compare two offers" });
    const cost = pair.getByText("Estimated annual cost", { exact: true });
    const picker = pair.getByRole("button", { name: /^Second offer/ });
    // Let the comparison finish expanding before positioning the sticky picker.
    await settledBox(pair);
    await cost.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await expect(picker).toBeInViewport();
    const y = () => cost.evaluate((el) => el.getBoundingClientRect().top);
    const before = (await settledBox(cost)).y;
    await picker.click();
    await page.getByRole("radio", { name: /Discovery Health/ }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(picker).toContainText("Discovery Health");
    await expect(picker).toBeFocused();
    await expect.poll(async () => Math.abs((await y()) - before)).toBeLessThan(2);
    await expect(pair.getByText("What to watch for")).toBeVisible();
  });

  test("the selected offer stays readable when its grid changes width", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference", colorScheme: "dark" });
    await page.setViewportSize({ width: 390, height: 844 });
    await openReply(page);
    await page.getByRole("button", { name: "Compare annual costs for 5 plans" }).click();
    await page.getByRole("button", { name: /View details for Bonitas BonStart Plus/ }).click();
    const sheet = page.getByRole("dialog", { name: "Offer details" });
    const provider = sheet.getByRole("heading", { name: "Bonitas" });
    await provider.waitFor();

    await page.setViewportSize({ width: 1200, height: 900 });
    await expect(provider).toBeInViewport();
    await expect(
      sheet.getByRole("button", { name: "Ask about the monthly cost" }),
    ).toBeInViewport();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(provider).toBeInViewport();
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
  });

  test("updates GP costs in dark mode", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => localStorage.setItem("truequote.theme", "dark"));
    await openReply(page);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.getByText("Estimate a year of costs", { exact: true }).click();
    const gp = page.locator("[data-inline-adjustment]");
    // Only the computed costs: the two yearly totals and the status sentence.
    // The static labels ("Events a year, per person:", "Chronic medicine") stay put.
    const costs = gp.locator("[data-gp-breakdown] dd, p[role='status']");
    const reply = page.locator('[data-surface="reply"]');
    const initial = await costs.allTextContents();
    const shadow = await reply.evaluate((el) => getComputedStyle(el).boxShadow);
    const plus = gp.getByRole("button", { name: /Increase gp visits/i });
    await plus.evaluate((el) => el.scrollIntoView({ behavior: "instant", block: "center" }));
    const before = (await plus.boundingBox())!.y;
    await plus.click();
    expect(Math.abs((await plus.boundingBox())!.y - before)).toBeLessThan(2);
    // Recomputation must not disturb the reply surface itself.
    await expect(reply).toHaveCSS("box-shadow", shadow);
    for (const [i, old] of initial.entries()) await expect(costs.nth(i)).not.toHaveText(old);
    await page.setViewportSize({ width: 320, height: 720 });
    await expect
      .poll(() => gp.evaluate((el) => el.scrollWidth - el.clientWidth))
      .toBeLessThanOrEqual(1);
    await expect(plus).toBeInViewport({ ratio: 0.95 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  });
  test("recalculates a verified home loan term", async ({ page }) => {
    const inputs = { principalZar: 1000000, termMonths: 240 };
    const output = { inputs, ...searchHomeLoan(inputs) };
    await openReply(page, [
      { id: "ask", role: "user", parts: [{ type: "text", text: "Compare home loans" }] },
      {
        id: "home",
        role: "assistant",
        parts: [
          {
            type: "tool-calculateHomeLoanOptions",
            toolCallId: "bond",
            state: "output-available",
            input: inputs,
            output,
          },
        ],
      },
    ]);
    const widget = page.locator("[data-inline-adjustment]");
    await widget.getByRole("button", { name: "180 months", exact: true }).click();
    const row = searchHomeLoan({ ...inputs, termMonths: 180 }).options.find(
      (r) => r.offerId === output.options[0].offerId,
    )!;
    await expect(widget).toContainText(formatZar(row.totalRepayableZar));
    await expect(widget).toContainText(row.finePrintCatch);
  });

  test("shows all conditions on a narrow phone", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await openReply(page);
    const catchBlock = page.locator("[data-inline-result] [data-catch-block]");
    await expect(catchBlock).toContainText(/non-network adds R13\s230/);
    await expect(catchBlock.getByText(/Chronic medicine from DSP/)).toBeVisible();
  });
  test("stacks compared attributes without losing regulated rows", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    const messages = structuredClone(fixture.messages);
    const parts = messages[1].parts.filter((part) => part.type !== "data-spec");
    const patches = [
      ["/root", "main"],
      [
        "/elements/main",
        { type: "SectionGrid", props: { title: "Comparison", columns: 1 }, children: ["terms"] },
      ],
      [
        "/elements/terms",
        {
          type: "CompareTableCard",
          props: { category: "medical", productIds: ["bonitas-bonstart-plus", "medihelp-medmove"] },
        },
      ],
    ].map(([path, value]) => ({
      type: "data-spec",
      data: { type: "patch", patch: { op: "add", path, value } },
    }));
    await openReply(page, [messages[0], { ...messages[1], parts: [...parts, ...patches] }]);
    await page.locator("[data-primary-action]").click();
    const terms = page.getByRole("region", { name: /Attribute comparison/ });
    await terms.waitFor();
    const focus = page.getByRole("region", { name: "Compare one term" });
    await focus.scrollIntoViewIfNeeded();
    await focus.getByRole("button", { name: "Term to compare" }).click();
    await page.getByRole("option", { name: "GP cover", exact: true }).click();
    await expect(focus).toContainText("89%");
    await expect(focus).toContainText("81%");
    expect(await focus.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await expect(terms.locator("dl")).toHaveCount(2);
    await expect(terms.locator("table")).toBeHidden();
    expect(
      await terms.evaluate((el) =>
        [el, ...el.querySelectorAll("*")]
          .filter((e) => e.clientWidth > 1 && e.scrollWidth > e.clientWidth + 1)
          .map((e) => e.tagName),
      ),
    ).toEqual([]);
    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(terms.getByRole("table")).toBeVisible();
  });
  const phone = { product: "phone" as const, sumInsuredZar: 6000 };
  const loan = { principalZar: 50000, termMonths: 36 };
  for (const [title, choice, expected, tool, input, output] of [
    ["Explore care costs", "Specialist consultation", "Scheme pays", null, null, null],
    [
      "Explore claim costs",
      "2 claims",
      "Total excess",
      "searchInsuranceQuotes",
      phone,
      searchInsurance(phone),
    ],
    [
      "Compare repayment scenarios",
      "24 months",
      "Overall change",
      "calculateCreditOptions",
      loan,
      searchCredit(loan),
    ],
  ] as const) {
    test("runs an inline scenario at phone width: " + title, async ({ page }, info) => {
      await page.setViewportSize({ width: 320, height: 740 });
      await openReply(
        page,
        tool
          ? [
              { id: "ask", role: "user", parts: [{ type: "text", text: "Compare my options" }] },
              {
                id: "result",
                role: "assistant",
                parts: [
                  {
                    type: "tool-" + tool,
                    toolCallId: "search",
                    state: "output-available",
                    input,
                    output: { inputs: input, ...output },
                  },
                ],
              },
            ]
          : fixture.messages,
      );
      if (!tool) await page.getByText("More", { exact: true }).click();
      const trigger = page.getByRole("button", { name: title });
      await trigger.scrollIntoViewIfNeeded();
      await trigger.click();
      const picker = page.getByRole("button", { name: "Scenario or term" });
      await picker.evaluate((node) => node.scrollIntoView({ block: "center" }));
      await picker.click();
      await page.getByRole("option", { name: choice, exact: true }).click();
      const explorer = page.locator("[data-scenario-explorer]");
      await expect(explorer).toContainText(expected);
      await expect(picker).toContainText(choice);
      expect(await explorer.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      const result = explorer.locator("section").first();
      if (tool === "calculateCreditOptions") {
        const next = result.getByRole("button", { name: "Next balance" });
        await next.evaluate((node) => node.scrollIntoView({ block: "center" }));
        await next.click();
        await expect(result.getByRole("status")).not.toContainText("Month 0");
        const chart = result.getByRole("slider", { name: "Loan balance over time" });
        await chart.press("End");
        await expect(chart).toHaveAttribute("aria-valuetext", /Month 24, R0/);
        await chart.press("Home");
        await expect(chart).toHaveAttribute("aria-valuenow", "0");
        const box = await chart.boundingBox();
        if (!box) throw new Error("Expected the balance chart");
        const x = box.x + box.width / 2;
        const y = box.y + box.height / 2;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x, y + 24, { steps: 4 });
        await page.mouse.up();
        await expect(chart).toHaveAttribute("aria-valuenow", "0");
        await chart.click();
        await expect(chart).not.toHaveAttribute("aria-valuenow", "0");
      }
      await result.evaluate((node) => node.scrollIntoView({ block: "center" }));
      await page.screenshot({ path: info.outputPath("scenario.png") });
      await page.setViewportSize({ width: 1280, height: 900 });
      await expect(picker).toContainText(choice);
      await explorer.getByRole("button", { name: "Reset", exact: true }).click();
      await expect(picker).not.toContainText(choice);
    });
  }
  test("keeps the selected loan and fee through mobile review and saves without contact", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    const results = searchCredit(loan);
    const selected = results.options[1];
    const decisions: {
      action: string;
      callbackRequested?: boolean;
      quote?: { productId: string };
    }[] = [];
    await page.route("**/api/decision", (route) => {
      const body = route.request().postDataJSON();
      decisions.push(body);
      return route.fulfill({
        json:
          body.action === "propose"
            ? { decisionId: "test-loan", quote: body.quote }
            : {
                reference: "TEST-REVIEW",
                at: Date.now(),
                callbackRequested: body.callbackRequested,
              },
      });
    });
    await openReply(page, [
      { id: "ask", role: "user", parts: [{ type: "text", text: "Compare personal loans" }] },
      {
        id: "result",
        role: "assistant",
        parts: [
          {
            type: "tool-calculateCreditOptions",
            toolCallId: "search",
            state: "output-available",
            input: loan,
            output: { inputs: loan, ...results },
          },
        ],
      },
    ]);
    await page.getByRole("radio", { name: selected.lender + ", " + selected.product }).check();
    await page.getByRole("button", { name: "View original offer" }).click();
    const detail = page.getByRole("dialog", { name: "Offer details" });
    await expect(detail.getByText("Impact", { exact: true })).toHaveCount(0);
    await detail.getByRole("button", { name: /Review offer for/ }).click();
    const review = page.getByRole("dialog", { name: "Review your offer" });
    const summary = review.locator("[data-offer-summary]");
    await expect(summary).toContainText(selected.lender);
    await expect(summary).toContainText(formatZar(selected.initiationFeeZar));
    await expect(summary).toContainText(formatZar(selected.monthlyTotalZar));
    await expect(review.getByRole("checkbox", { name: "I want one callback" })).not.toBeChecked();
    const save = review.getByRole("button", { name: "Save dated summary" });
    await expect(save).toBeInViewport({ ratio: 1 });
    await save.click();
    const receipt = page.getByRole("dialog", { name: "Summary saved" });
    await expect(receipt.getByText("TEST-REVIEW")).toBeVisible();
    await expect(receipt.getByRole("heading", { name: "Your dated summary" })).toBeFocused();
    expect(decisions).toMatchObject([
      { action: "propose", quote: { productId: selected.offerId } },
      { action: "confirm", callbackRequested: false },
    ]);
  });

  const limit = { desiredLimitZar: 20000 };
  test("a final spoken account fee selects only the open comparison", async ({ page }) => {
    await page.addInitScript(() => {
      class Recognition {
        onresult?: (event: unknown) => void;
        start() {
          this.onresult?.({
            results: [Object.assign([{ transcript: "Compare account fee." }], { isFinal: true })],
          });
        }
        abort() {}
      }
      Object.defineProperty(window, "SpeechRecognition", {
        value: Recognition,
        configurable: true,
      });
    });
    await openReply(page, [
      { id: "ask", role: "user", parts: [{ type: "text", text: "Compare credit cards" }] },
      {
        id: "result",
        role: "assistant",
        parts: [
          {
            type: "tool-searchCreditCards",
            toolCallId: "cards",
            state: "output-available",
            input: limit,
            output: { inputs: limit, ...searchCreditCards(limit) },
          },
        ],
      },
    ]);
    const open = page.getByRole("button", { name: "Compare offer terms" });
    await open.scrollIntoViewIfNeeded();
    await open.click();
    const explorer = page.locator("[data-scenario-explorer]");
    await explorer.getByRole("button", { name: "Compare by voice" }).click();
    await explorer.getByRole("button", { name: "Start listening" }).click();
    await expect(explorer.getByRole("button", { name: "Scenario or term" })).toContainText(
      "Account fee a month",
    );
    await expect(page.locator("textarea[data-composer-field]")).toHaveValue("");
  });
  const payoff = { balanceZar: 20000, monthlyPaymentZar: 1000 };
  for (const [tool, inputs, results, label] of [
    ["searchInsuranceQuotes", phone, searchInsurance(phone), "Purchase price in rand"],
    ["calculateCreditOptions", loan, searchCredit(loan), "Repayment term"],
    ["searchCreditCards", limit, searchCreditCards(limit), "Desired limit in rand"],
    ["calculateCreditCardOptions", payoff, searchCreditCard(payoff), "Monthly payment in rand"],
  ] as const) {
    test("offers one live adjustment for " + tool, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 720 });
      await openReply(page, [
        { id: "ask", role: "user", parts: [{ type: "text", text: "Compare my options" }] },
        {
          id: "result",
          role: "assistant",
          parts: [
            {
              type: "tool-" + tool,
              toolCallId: "search",
              state: "output-available",
              input: inputs,
              output: { inputs, ...results },
            },
          ],
        },
      ]);
      await expect(page.getByLabel(label, { exact: true })).toBeVisible();
      if (tool === "searchInsuranceQuotes") {
        const next = searchInsurance(phone).quotes[0];
        await expect(page.getByRole("combobox", { name: "Change offer" })).toHaveCount(0);
        const reply = page.locator('[data-surface="reply"]');
        await expect(reply.locator("[data-catch-block]")).toContainText(next.finePrintCatch);
        await expect(reply.locator("[data-inline-figure]")).toContainText(
          formatZar(next.monthlyPremiumZar),
        );
        await expect(reply.locator("[data-primary-action]")).toHaveText("View original offer");
        const cover = page.getByLabel(label, { exact: true });
        await reply.getByRole("radio", { name: "Monthly", exact: true }).click();
        const adjusted = { ...phone, sumInsuredZar: 3500 };
        const estimate = searchInsurance(adjusted).quotes.find((q) => q.planId === next.planId)!;
        await cover.fill(String(adjusted.sumInsuredZar));
        await cover.blur();
        await expect(cover).toHaveValue(formatZar(adjusted.sumInsuredZar));
        await expect(
          reply
            .locator("[data-inline-adjustment]")
            .getByText(formatZar(estimate.monthlyPremiumZar), { exact: true }),
        ).toBeVisible();
      }
      await expect(page.locator("[data-catch-block]").first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    });
  }
});
