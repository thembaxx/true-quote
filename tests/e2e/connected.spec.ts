import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import fixture from "../fixtures/medical-transcript.json";
import { openReady } from "./open-ready";
import { settledClick } from "./settle";
test.beforeEach(async ({ page }) => {
  await page.route("**/api/generate-ui", (r) => r.abort());
  await page.goto("/app");
  await openReady(page);
  await page.evaluate(({ chatId, messages }) => {
    sessionStorage.setItem("truequote.chat", chatId);
    sessionStorage.setItem("truequote.messages." + chatId, JSON.stringify(messages));
  }, fixture);
  await page.reload();
  await openReady(page);
});
test("connects the working budget, answer and canvas without a model", async ({ page }) => {
  await page.getByText("More comparison tools", { exact: true }).click();
  await page.getByRole("button", { name: "Composer options" }).click();
  await page.getByRole("button", { name: "Adjust monthly budget", exact: true }).click();
  await page.getByRole("textbox", { name: "Monthly budget (R)", exact: true }).fill("4000");
  await page.getByRole("button", { name: "Use in this answer" }).click();
  await expect(page.getByText("Check each gap", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: /Open comparison canvas/ })
    .first()
    .click();
  const explorer = page.getByRole("region", { name: "Decision explorer" });
  await explorer.getByText("Explore trade-offs", { exact: true }).click();
  await expect(explorer.getByText(/Both axes start/)).toBeVisible();
  await explorer.getByText(/Scenario Studio/).click();
  await expect(explorer.getByLabel("Monthly budget (R)", { exact: true })).toHaveValue("4000");
  await expect(explorer.getByText("Check each gap", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});
test("journal stays private in text and CSV downloads", async ({ page }) => {
  await page.getByText("More comparison tools", { exact: true }).click();
  await page.getByText("Review decision", { exact: true }).click();
  await page.getByText("Decision journal", { exact: true }).click();
  await settledClick(page.getByRole("button", { name: "Preferred offer", exact: true }));
  await settledClick(
    page.getByRole("listbox", { name: "Preferred offer" }).getByRole("option").nth(1),
  );
  await page.getByLabel(/Why I prefer/).fill("Private detail");
  await page.getByLabel("Review or renewal date").fill("2030-05-01");
  await page.getByRole("button", { name: "Save decision", exact: true }).click();
  await page.getByRole("button", { name: "Preview report" }).click();
  for (const type of ["CSV", "text"]) {
    const pending = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download " + type, exact: true }).click();
    const data = await readFile(await (await pending).path(), "utf8");
    expect(data).not.toMatch(/Private detail|2030-05-01|2 adults/);
    expect(data.length).toBeGreaterThan(80);
  }
});
test("local document search finds a term and flags duplicate labels", async ({ page }) => {
  await page.getByRole("textbox", { name: "Ask a follow-up" }).click();
  await page.getByLabel("Review a quote on this device").click();
  await page.getByLabel("Existing quote", { exact: true }).setInputFiles({
    name: "test.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(
      "Monthly premium R100\nMonthly premium R100\nRenewal date 2028-12-01\nPrivate wording",
    ),
  });
  await page.getByText("Second opinion, search and review").click();
  await expect(page.getByText(/Repeated labels/)).toBeVisible();
  await expect(page.getByText(/Page 1, Renewal date/)).toBeVisible();
  await page.getByLabel("Search document text").fill("wording");
  await expect(page.locator("mark").filter({ hasText: "wording" })).toBeVisible();
  await page.getByRole("button", { name: "Draft questions for the provider" }).click();
  const value = await page.getByLabel(/Editable draft/).inputValue();
  expect(value).toContain("repeated amounts");
  expect(value).not.toContain("Private wording");
});
test("reading mode preserves restrictions and allows a different comparison lens", async ({
  page,
}) => {
  await page.getByText("More comparison tools", { exact: true }).click();
  await page.getByRole("button", { name: "Reading mode", exact: true }).first().click();
  const reader = page.getByRole("dialog", { name: "Reading mode" });
  await settledClick(reader.getByRole("button", { name: "Compare by" }));
  await settledClick(
    reader.getByRole("listbox", { name: "Compare by" }).getByRole("option").nth(1),
  );
  await expect(reader.getByText(/Indicative amounts/)).toBeVisible();
  await expect(reader.getByRole("button", { name: /Read aloud/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(reader).toBeHidden();
});
