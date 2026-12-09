import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

// No agent steps here: exact locators and assertions only, so the suite needs no model
// key and gives the same result on every run.

test("the desk renders its empty state", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "What are we comparing?" })).toBeVisible();
  await expect(page.getByLabel("Describe what you need to compare")).toBeVisible();
  await expect(page.getByRole("group", { name: "Example comparisons" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Send request" })).toBeDisabled();
});

test("typing an intent enables sending", async ({ page }) => {
  await page.goto("/");

  // Real keystrokes, not fill(): Playwright's fill() does not set a value
  // React's controlled textarea accepts in WebKit (verified live), while
  // typing works in every engine.
  await page
    .getByLabel("Describe what you need to compare")
    .pressSequentially("Compare medical aid for my family.");

  await expect(page.getByRole("button", { name: "Send request" })).toBeEnabled();
});

test("help accordion expands answers in place", async ({ page }) => {
  await page.goto("/help");

  const prices = page.getByRole("button", { name: /Where do the prices come from/ });
  await expect(prices).toHaveAttribute("aria-expanded", "false");

  await prices.click();
  await expect(prices).toHaveAttribute("aria-expanded", "true");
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

  await expect(page.getByRole("heading", { name: "What are we comparing?" })).toBeVisible();
  await expect(page.getByLabel("Describe what you need to compare")).toBeVisible();
});

test("mobile result cards start compact and reveal everything on tap", async ({ page }) => {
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

  const toggle = page.getByRole("button", {
    name: "Show all details for Bonitas BonStart Plus",
  });
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");

  const displayOf = () =>
    page.evaluate(() => {
      const el = document.querySelector("[data-deck-card] [data-card-more]");
      return el ? getComputedStyle(el).display : "absent";
    });
  await expect(await displayOf()).toBe("none");

  // The desk rule: the catch and the structured charges lead the price at
  // every width. On a phone the catch prose clamps to three lines (it
  // would otherwise set the whole swipe row's height) — but the structured
  // charges stay visible before any tap, and one tap expands the catch
  // whole, in place.
  const catchVisibleWhole = await page.evaluate(() => {
    const card = document.querySelector("[data-deck-card]");
    // keepMoneyTogether swaps the space inside a grouped amount for a
    // non-breaking space; normalise before matching.
    return Boolean(card?.textContent?.replace(/\u00a0/g, " ").includes("non-network adds R13 230"));
  });
  await expect(catchVisibleWhole).toBe(true);
  const catchClamped = await page.evaluate(() => {
    const el = document.querySelector("[data-deck-card] [data-catch]");
    return Boolean(el && el.scrollHeight > el.clientHeight + 4);
  });
  await expect(catchClamped).toBe(true);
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

  await toggle.click();
  // The toggle relabels itself to "Show less …" once expanded.
  await expect(
    page.getByRole("button", { name: "Show less for Bonitas BonStart Plus" }),
  ).toHaveAttribute("aria-expanded", "true");
  await expect(await displayOf()).not.toBe("none");
  // Expanding releases the catch clamp in place: no second tap, no sheet.
  const catchExpanded = await page.evaluate(() => {
    const el = document.querySelector("[data-deck-card] [data-catch]");
    return Boolean(el && el.scrollHeight <= el.clientHeight + 2);
  });
  await expect(catchExpanded).toBe(true);

  await page
    .getByRole("button", { name: "View details for Bonitas BonStart Plus and shortlist" })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("button", { name: /Shortlist quote/ })).toBeVisible();
  // The sheet carries the catch whole as well.
  const sheetHasFullCatch = await page.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    return Boolean(dlg?.textContent?.includes("authorisation after 10th"));
  });
  await expect(sheetHasFullCatch).toBe(true);
});

test("/quote redirects to the desk", async ({ page }) => {
  await page.goto("/quote");

  await expect(page).toHaveURL(/\/$/);
  await expect(page).toHaveTitle(/True Quote|ClearCompare/i);
});

test("the menu switches appearance and it persists", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("button", { name: "Open menu" }).click();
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

test("saved quotes compare side by side, differences only on request", async ({ page }) => {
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
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");

  const filteredText = await page.evaluate(
    () => document.querySelector("table")?.textContent?.replace(/\s+/g, " ") ?? "",
  );
  // The identical risk row (R900 everywhere) is filtered out of the matrix.
  await expect(filteredText).not.toContain("Expected out-of-pocket");
  await expect(filteredText).toContain("Monthly");
});
