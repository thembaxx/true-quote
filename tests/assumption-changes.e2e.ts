import { readFileSync } from "node:fs";
import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";

// Decision-specific refinements use the shipped fixture and the existing
// engines, without calling a model or submitting a fee-related application.
describe("scenario consequence feedback", { tags: ["cards", "followup"] }, () => {
  test.beforeEach(async ({ app, browser, screen }) => {
    const fixture = JSON.parse(
      readFileSync(new URL("./fixtures/medical-transcript.json", import.meta.url), "utf8"),
    ) as { chatId: string; messages: unknown };
    await app.open("/app");
    await browser.evaluate((seed: string) => {
      const parsed = JSON.parse(seed) as { chatId: string; messages: unknown };
      sessionStorage.setItem("truequote.chat", parsed.chatId);
      sessionStorage.setItem(
        `truequote.messages.${parsed.chatId}`,
        JSON.stringify(parsed.messages),
      );
      return null;
    }, JSON.stringify(fixture));
    await app.open("/app");
    await screen.getByRole("button", "More comparison tools").waitFor();
  });

  test("explains and resets the same pair's GP assumption on a phone", async ({
    screen,
    browser,
  }) => {
    await browser.setViewport({ width: 360, height: 800 });
    await screen.getByRole("button", "More comparison tools").tap();
    await screen.getByText("Can GP visits change which plan costs less?").tap();
    const comparison = screen.getByRole("region", "GP scenario comparison");
    await comparison.getByLabel("GP visits per year").fill("5");
    const consequence = comparison.getByRole("region", "What changed");
    await consequence.waitFor();

    await expect(consequence).toContainText("GP visits: 4 visits → 5 visits");
    await expect(consequence).toContainText(/Your GP share:.*R320.*R400/);
    await comparison.getByRole("button", "Reset to 4 visits").tap();

    await expect(comparison.getByRole("region", "What changed")).toHaveCount(0);
    await expect(comparison.getByLabel("GP visits per year")).toHaveValue("4");
    const overflow = await browser.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });

  test("shows the previous and current budget without changing provider prices", async ({
    screen,
  }) => {
    await screen.getByRole("button", "Composer options").tap();
    const adjust = screen.getByRole("button", "Adjust monthly budget");
    await adjust.tap();
    await screen.getByLabel("Monthly budget (R)").fill("9000");
    await screen.getByRole("button", "Use in this answer").tap();
    await adjust.tap();
    await screen.getByLabel("Monthly budget (R)").fill("8000");
    await screen.getByRole("button", "Use in this answer").tap();

    const change = screen.getByRole("region", "Budget change");
    await change.waitFor();
    await expect(change).toContainText("Before this limit, 4 of 5 monthly payments fit.");
    await expect(change).toContainText("3 of 5 monthly payments fit");
    await expect(change).toContainText("The limit does not change provider prices.");
    await adjust.tap();
    await expect(screen.getByLabel("Monthly budget (R)")).toHaveValue("8000");
    await expect(screen.getByRole("button", "Clear limit")).toHaveCount(1);
    await expect(screen.getByRole("button", "Undo")).toHaveCount(1);
    await screen.getByRole("button", "More comparison tools").press("Enter");
    await screen.getByRole("button", "Review decision").waitFor();
    await expect(screen.getByRole("region", "Budget change")).toHaveCount(1);
    await expect(screen.getByRole("button", "Clear limit")).toHaveCount(1);
    await expect(screen.getByRole("button", "Undo")).toHaveCount(1);
    await screen.getByRole("button", "Composer options").tap();
    await expect(change).toBeVisible();

    await screen.getByRole("button", "Composer options").tap();
    await adjust.tap();
    await change.getByRole("button", "Undo").tap();
    await expect(screen.getByLabel("Monthly budget (R)")).toHaveValue("9000");
    await screen.getByLabel("Monthly budget (R)").fill("8000");
    await screen.getByRole("button", "Use in this answer").tap();

    await change.getByRole("button", "Clear limit").tap();
    await expect(change).toHaveCount(0);
    await adjust.tap();
    await screen.getByRole("button", "Undo").tap();
    await expect(change).toContainText("3 of 5 monthly payments fit");
    await expect(screen.getByLabel("Monthly budget (R)")).toHaveValue("8000");
  });
});
