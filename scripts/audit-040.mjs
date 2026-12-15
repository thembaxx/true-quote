import { execFileSync } from "node:child_process";
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { fork } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
const [stage = "candidate"] = process.argv.slice(2);
if (!["baseline", "candidate"].includes(stage)) throw Error("Choose baseline or candidate");
const extraOnly = process.argv.includes("--extra");
const adaptive = process.argv.includes("--adaptive");
const out = adaptive ? "docs/research/041/" + stage : "docs/research/040/" + stage;
mkdirSync(out, { recursive: true });
const fixture = JSON.parse(readFileSync("tests/fixtures/medical-transcript.json", "utf8"));
const examples = JSON.parse(
  execFileSync(process.execPath, ["scripts/fixtures-040.mjs"], { encoding: "utf8" }),
);
const base = "http://127.0.0.1:3417";
const server = fork("node_modules/next/dist/bin/next", ["start", "-p", "3417", "-H", "127.0.0.1"], {
  windowsHide: true,
});
let browser;
try {
  for (let i = 0; i < 50; i++) {
    if (
      await fetch(base)
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await delay(300);
  }
  browser = await chromium.launch();
  const results = [];
  for (const width of extraOnly ? [360, 1440] : [360, 1440, 320, 390, 768]) {
    for (const theme of ["light", "dark"]) {
      for (
        let trial = 1;
        trial <= (!extraOnly && width === 360 && theme === "light" ? 5 : 1);
        trial++
      ) {
        const context = await browser.newContext({
          viewport: { width, height: width < 500 ? 800 : 920 },
          colorScheme: theme,
          reducedMotion: "reduce",
        });
        const page = await context.newPage();

        let unexpectedRequests = 0;
        page.on("request", (req) => {
          if (/ocr|tesseract|traineddata|splash/i.test(new URL(req.url()).pathname))
            unexpectedRequests++;
        });
        await page.addInitScript(() => {
          window.layoutShiftTotal = 0;
          new PerformanceObserver((entries) => {
            for (const entry of entries.getEntries())
              if (!entry.hadRecentInput) window.layoutShiftTotal += entry.value;
          }).observe({ type: "layout-shift", buffered: true });
        });
        const file = out + "/" + width + "-" + theme;
        const snap = async (label) => {
          if (extraOnly && ["answer", "entry", "detail", "follow-up"].includes(label)) return;
          if (adaptive && !["entry", "answer", "draft", "chart", "decision"].includes(label))
            return;
          if (trial === 1 && [360, 1440].includes(width))
            await page.screenshot({ path: file + "-" + label + ".png", animations: "disabled" });
        };
        await page.goto(base);
        await page.waitForFunction(() => performance.getEntriesByName("quotedesk.editable").length);
        const cold = await page.evaluate(
          () => performance.getEntriesByName("quotedesk.editable")[0].duration,
        );
        await snap("entry");
        const coldStats = await page.evaluate(() => ({
          coldBytes: performance
            .getEntriesByType("resource")
            .reduce((a, b) => a + b.transferSize, 0),
          coldShifts: window.layoutShiftTotal,
        }));
        await page.evaluate(({ chatId, messages }) => {
          sessionStorage.setItem("truequote.chat", chatId);
          sessionStorage.setItem("truequote.messages." + chatId, JSON.stringify(messages));
        }, fixture);
        await page.reload();
        await page.waitForFunction(
          () => performance.getEntriesByName("quotedesk.first-verified").length,
        );
        await page
          .getByRole("button", { name: /View details for Bonitas BonStart Plus/ })
          .first()
          .waitFor();
        await page.evaluate(() => document.fonts.ready);
        await snap("answer");
        if (stage === "candidate" && width === 360) {
          const row = await page.getByRole("button", { name: "Edit 2 adults" }).boundingBox();
          const matched = await page.getByText("Matched", { exact: true }).first().boundingBox();
          if (!row || !matched || Math.abs(row.y - matched.y) > 12)
            throw Error("Household edits pushed the price below the fold");
        }
        results.push({
          width,
          theme,
          trial,
          cold,
          ...coldStats,
          unexpectedRequests,
          ...(await page.evaluate(() => ({
            restoredShifts: window.layoutShiftTotal,
            restored: performance.getEntriesByName("quotedesk.first-verified")[0].duration,
            overflow: document.documentElement.scrollWidth - innerWidth,
            bytes: performance.getEntriesByType("resource").reduce((a, b) => a + b.transferSize, 0),
          }))),
        });
        if (!extraOnly)
          writeFileSync(out + "/measurements.json", JSON.stringify(results, null, 2) + "\n");
        if (trial === 1 && [360, 1440].includes(width)) {
          if (adaptive) {
            const box = page.getByLabel("Ask a follow-up");
            await box.fill("What if we cover 3 adults and 2 children?");
            await page.getByRole("group", { name: "Draft details" }).waitFor();
            await snap("draft");
            await box.fill("");
            await box.blur();
          }
          if (stage === "candidate") {
            await page.getByRole("button", { name: "Edit 2 adults" }).click();
            await page
              .getByRole("group", { name: "Edit comparison details" })
              .getByRole("textbox")
              .fill("3");
            await snap("edit");
            await page.getByRole("button", { name: "Cancel", exact: true }).click();
          }
          await page
            .getByRole("button", { name: /View details for Bonitas BonStart Plus/ })
            .first()
            .click();
          await page.getByRole("button", { name: "Ask about this catch" }).waitFor();
          await snap("detail");
          await page.route("**/api/generate-ui", (route) => route.abort());
          await page.getByRole("button", { name: "Ask about this catch" }).click();
          await page.getByLabel("Ask a follow-up").fill("Why would I pay that?");
          await page.getByRole("button", { name: "Send and compare" }).click();
          await page.getByText("Compare catches across options").waitFor();
          await page
            .locator("[data-user-turn]")
            .last()
            .evaluate((el) => el.scrollIntoView({ block: "start" }));
          await snap("follow-up");
          await page.getByLabel("Ask a follow-up").fill("Is my hospital covered?");
          await page.getByRole("button", { name: "Send and compare" }).click();
          await page.getByRole("button", { name: "Copy provider question" }).waitFor();
          await page
            .locator("[data-user-turn]")
            .last()
            .evaluate((el) => el.scrollIntoView({ block: "start" }));
          await snap("network");
          if (stage === "candidate") {
            const review = page.getByText("Review decision", { exact: true }).first();
            await review.click();
            await page.getByRole("button", { name: "Save decision" }).first().waitFor();
            await review.evaluate((el) => {
              el.scrollIntoView({ block: "start" });
              scrollBy(0, -90);
            });
            await snap("decision");
            if (adaptive) {
              await page.getByText("Can GP visits change which plan costs less?").first().click();
              const slider = page
                .getByRole("slider", { name: /Explore annual difference/ })
                .first();
              await slider.press("End");
              await slider.evaluate((el) => el.scrollIntoView({ block: "center" }));
              await snap("chart");
            }
          }
          for (const [key, messages] of Object.entries(adaptive ? {} : examples)) {
            await page.evaluate(
              ({ key, messages }) => {
                sessionStorage.clear();
                sessionStorage.setItem("truequote.chat", key);
                sessionStorage.setItem("truequote.messages." + key, JSON.stringify(messages));
              },
              { key, messages },
            );
            await page.goto(base);
            await page.getByText("Matched", { exact: true }).first().waitFor();
            await page.evaluate(() => document.fonts.ready);
            await snap(key);
          }
          if (!adaptive && width === 360)
            for (const path of ["help", "privacy", "data-usage", "accessibility"]) {
              const res = await page.goto(base + "/" + path);
              if (!res.ok()) throw Error(path);
              await page.evaluate(() => document.fonts.ready);
              await snap(path);
            }
        }
        await context.close();
      }
    }
  }
} finally {
  await browser?.close();
  server.kill();
}
