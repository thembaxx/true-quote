import { test, expect } from "@playwright/test";
import fixture from "../fixtures/medical-transcript.json";
import { openReady } from "./open-ready";
test("composer updates only the chosen draft value", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await openReady(page);
  const box = page.getByLabel("What are you comparing?");
  await box.fill("Compare a personal loan of R50 000 over 36 months");
  const editor = page.getByRole("group", { name: "Draft details" });
  await editor.getByRole("button", { name: "36-month term" }).click();
  await editor.getByRole("textbox").fill("38");
  await editor.getByRole("button", { name: "Increase term" }).click();
  await editor.getByRole("button", { name: "Apply" }).click();
  await expect(box).toHaveValue("Compare a personal loan of R50 000 over 39 months");
  await expect(box).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});
test("a dropped quote stays local and preserves draft", async ({ page }) => {
  await page.goto("/");
  await openReady(page);
  const box = page.getByLabel("What are you comparing?");
  await box.fill("Keep my question");
  await box.evaluate((el) => {
    const transfer = new DataTransfer();
    transfer.items.add(
      new File(["Monthly premium: R1 234.50"], "sample.txt", { type: "text/plain" }),
    );
    el.dispatchEvent(
      new DragEvent("drop", { dataTransfer: transfer, bubbles: true, cancelable: true }),
    );
  });
  const dialog = page.getByRole("dialog", { name: "Review an existing quote" });
  await dialog.getByRole("button", { name: "Use as current payment" }).click();
  await expect(dialog.getByText(/Ready for a budget check/)).toBeVisible();
  await dialog.getByRole("button", { name: "Return to draft" }).click();
  await expect(box).toHaveValue("Keep my question");
});
test("chart and exact visits stay in sync", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(({ chatId, messages }) => {
    sessionStorage.setItem("truequote.chat", chatId);
    sessionStorage.setItem("truequote.messages." + chatId, JSON.stringify(messages));
  }, fixture);
  await page.reload();
  await openReady(page);
  await page.getByText("More comparison tools", { exact: true }).click();
  await page.getByText("Can GP visits change which plan costs less?").click();
  const gp = page.getByRole("region", {
    name: "Can GP visits change which plan costs less?",
    exact: true,
  });
  const visits = gp.getByRole("textbox", { name: "GP visits per year", exact: true });
  const chart = page.getByRole("slider", { name: /Explore annual difference/ });
  await chart.press("End");
  await expect(visits).toHaveValue("24");
  await visits.fill("5");
  await expect(chart).toHaveValue("5");
});

test("household reuse requires a tap and respects tab-only mode", async ({ page }) => {
  await page.goto("/");
  await openReady(page);
  await page.evaluate(() =>
    localStorage.setItem("truequote.household-counts", JSON.stringify({ adults: 2, children: 1 })),
  );
  const box = page.getByLabel("What are you comparing?");
  await box.focus();
  const shortcut = page.getByRole("button", { name: "Use saved household for medical aid" });
  await expect(box).toHaveValue("");
  await shortcut.click();
  await expect(box).toHaveValue("Compare medical aid for 2 adults and 1 child");
  await box.fill("");
  await page.evaluate(() => sessionStorage.setItem("truequote.tabOnly", "1"));
  await page.reload();
  await openReady(page);
  await box.focus();
  await expect(shortcut).toHaveCount(0);
});
test("an old rate source cannot create a new decision report", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(({ chatId, messages }) => {
    sessionStorage.setItem("truequote.chat", chatId);
    sessionStorage.setItem(
      "truequote.messages." + chatId,
      JSON.stringify(messages).replaceAll("2027-01-01", "2025-01-01"),
    );
  }, fixture);
  await page.reload();
  await openReady(page);
  await expect(page.getByText(/Rate source changed/)).toBeVisible();
  await expect(page.getByText("Review decision", { exact: true })).toHaveCount(0);
});
test("monthly limits show the gap on each side without sending a prompt", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(({ chatId, messages }) => {
    sessionStorage.setItem("truequote.chat", chatId);
    sessionStorage.setItem("truequote.messages." + chatId, JSON.stringify(messages));
  }, fixture);
  await page.reload();
  await openReady(page);
  await page.getByText("More comparison tools", { exact: true }).click();
  await page.getByText("Ask about a figure or check my budget", { exact: true }).click();
  await page.getByText("Compare with what I pay and set limits", { exact: true }).click();
  await page.getByLabel("Monthly payment limit (R)", { exact: true }).fill("7000");
  await expect(page.getByText(/R799 left/)).toBeVisible();
  await expect(page.getByText(/R392 over/)).toBeVisible();
  const baseline = page.getByLabel("What I pay now per month (R)");
  await baseline.fill("1");
  await expect(page.getByText(/No matching option has a lower monthly payment/)).toBeVisible();
  await baseline.fill("7000");
  await expect(page.getByText(/matching option(s)? costs? less per month/)).toBeVisible();
});
