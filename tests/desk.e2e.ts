import { test } from "@e2e-dev/web";
import { expect } from "e2e";

// No agent steps here: exact locators and assertions only, so the suite needs no model
// key and gives the same result on every run.

test("the desk renders its empty state", async ({ app, screen }) => {
  await app.open("/");

  await expect(screen.getByRole("heading", "What are we comparing?")).toBeVisible();
  await expect(screen.getByLabel("Describe what you need to compare")).toBeVisible();
  await expect(screen.getByRole("group", "Example comparisons")).toBeVisible();
  await expect(screen.getByRole("button", "Send request")).toBeDisabled();
});

test("typing an intent enables sending", async ({ app, screen }) => {
  await app.open("/");

  await screen
    .getByLabel("Describe what you need to compare")
    .fill("Compare medical aid for my family.");

  await expect(screen.getByRole("button", "Send request")).toBeEnabled();
});

test("help accordion expands answers in place", async ({ app, screen }) => {
  await app.open("/help");

  const prices = screen.getByRole("button", /Where do the prices come from/);
  await expect(prices).toHaveAttribute("aria-expanded", "false");

  await prices.click();
  await expect(prices).toHaveAttribute("aria-expanded", "true");
  await expect(screen.getByText(/Every rand on a card matches a line/)).toBeVisible();
});

test("privacy contents links jump to their sections", async ({ app, screen, browser }) => {
  await app.open("/privacy");

  await screen.getByRole("link", /Your rights/).click();
  await expect(browser).toHaveURL(/#your-rights$/);
  await expect(screen.getByRole("heading", "Your rights")).toBeVisible();
});

test("the desk renders at phone width", async ({ app, screen, browser }) => {
  await browser.setViewport({ width: 390, height: 844 });
  await app.open("/");

  await expect(screen.getByRole("heading", "What are we comparing?")).toBeVisible();
  await expect(screen.getByLabel("Describe what you need to compare")).toBeVisible();
});

test("/quote redirects to the desk", async ({ app, browser }) => {
  await app.open("/quote");

  await expect(browser).toHaveURL("/");
  await expect(browser).toHaveTitle(/True Quote|ClearCompare/i);
});

test("the menu switches appearance and it persists", async ({ app, screen, browser }) => {
  await app.open("/");

  await screen.getByRole("button", "Open menu").click();
  await expect(screen.getByRole("dialog")).toBeVisible();
  await expect(screen.getByRole("heading", "Your details")).toBeVisible();

  await screen.getByRole("radio", { name: "Dark" }).click();
  const theme = await browser.evaluate(() => document.documentElement.dataset.theme ?? null);
  await expect(theme).toBe("dark");

  await app.open("/");
  const themeAfterReload = await browser.evaluate(
    () => document.documentElement.dataset.theme ?? null,
  );
  await expect(themeAfterReload).toBe("dark");
});

test("saved quotes compare side by side, differences only on request", async ({
  app,
  screen,
  browser,
}) => {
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

  const matrixText = await browser.evaluate(
    () => document.querySelector("table")?.textContent?.replace(/\s+/g, " ") ?? "",
  );
  await expect(matrixText).toContain("Monthly");
  await expect(matrixText).toContain("R4 119");

  const toggle = screen.getByRole("button", "Differences only");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");

  const filteredText = await browser.evaluate(
    () => document.querySelector("table")?.textContent?.replace(/\s+/g, " ") ?? "",
  );
  // The identical risk row (R900 everywhere) is filtered out of the matrix.
  await expect(filteredText).not.toContain("Expected out-of-pocket");
  await expect(filteredText).toContain("Monthly");
});
