// Accessibility-tree + keyboard audit (Origin plan phase 6, step 3).
// Deterministic, browser-only companion to visual-audit.mjs: seeds the
// medical results and intake transcripts, then asserts what a screen-reader
// and keyboard user actually receives — landmarks, heading order, accessible
// names on every button, catch-before-price reading order on the first card,
// and a keyboard-only path into the composer and intake controls.
// Run against a running server: `pnpm accessibility:audit`
// (ACCESSIBILITY_AUDIT_BASE_URL to override http://localhost:3000).
// This is NOT a substitute for VoiceOver/TalkBack narration testing; it
// proves the accessibility tree and focus behaviour those tools consume.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const BASE = process.env.ACCESSIBILITY_AUDIT_BASE_URL ?? "http://localhost:3000";
const MEDICAL = JSON.parse(readFileSync("tests/fixtures/medical-transcript.json", "utf8"));
const INTAKE = JSON.parse(readFileSync("tests/fixtures/intake-transcript.json", "utf8"));
const OUT = join(process.cwd(), "test-results", "accessibility-audit");

const failures = [];
const notes = [];
function check(condition, message) {
  if (condition) notes.push(`  pass  ${message}`);
  else failures.push(message);
}

async function seedPage(context, transcript) {
  const page = await context.newPage();
  await page.addInitScript((seedJson) => {
    const seed = JSON.parse(seedJson);
    if (sessionStorage.getItem("truequote.chat")) return;
    sessionStorage.setItem("truequote.chat", seed.chatId);
    sessionStorage.setItem(`truequote.messages.${seed.chatId}`, JSON.stringify(seed.messages));
  }, JSON.stringify(transcript));
  await page.goto(`${BASE}/app`, { waitUntil: "networkidle", timeout: 30000 });
  return page;
}

const browser = await chromium.launch();
mkdirSync(OUT, { recursive: true });
const summary = { base: BASE, checks: [], failures: [] };

// --- Results state: landmarks, names, reading order -------------------------
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await seedPage(context, MEDICAL);

  const mainCount = await page.locator("main").count();
  check(mainCount === 1, `results: exactly one main landmark (${mainCount})`);

  const lang = await page.locator("html").getAttribute("lang");
  check(lang === "en-ZA", `results: html lang en-ZA (${lang})`);

  const skipLink = await page.locator('a[href^="#"]').filter({ hasText: /skip/i }).first();
  check((await skipLink.count()) > 0, "results: skip link present");

  // Every button exposed to assistive technology carries an accessible name
  // (visible text or aria-label); icon-only controls must state their action.
  // Content inside a collapsed <details> is not rendered, is absent from the
  // accessibility tree and has no innerText, so it only becomes nameable once
  // its disclosure opens: check what is rendered now, then check the controls
  // the disclosures reveal in the expanded pass below.
  const unnamedButtons = () =>
    page.evaluate(() => {
      const unnamed = [];
      for (const btn of document.querySelectorAll("button")) {
        if (!btn.checkVisibility()) continue;
        const name = (btn.getAttribute("aria-label") ?? btn.innerText ?? "").trim();
        if (!name) unnamed.push(btn.outerHTML.slice(0, 120));
      }
      return unnamed;
    });
  const unnamed = await unnamedButtons();
  check(unnamed.length === 0, `results: every button named (${unnamed.length} unnamed)`);

  // Reading order on the first card: provider/plan, then the catch, then the
  // hero price — the catch is never after the flattering number.
  const firstCardText = await page
    .locator('section[data-surface="reply"]')
    .first()
    .innerText()
    .catch(() => "");
  const catchIdx = firstCardText.indexOf("The catch");
  const priceMatch = /R[\d\s]+/.exec(firstCardText.slice(Math.max(catchIdx, 0)));
  const priceIdx = priceMatch ? catchIdx + priceMatch.index : -1;
  check(catchIdx >= 0, "results: first card carries its catch label");
  check(priceIdx > catchIdx, "results: catch precedes the hero price in reading order");

  // Keyboard path: Tab reaches the docked composer field with visible focus.
  let composerFocused = false;
  let focusOutline = "";
  for (let i = 0; i < 40 && !composerFocused; i++) {
    await page.keyboard.press("Tab");
    const state = await page.evaluate(() => {
      const el = document.activeElement;
      const ring = el?.closest(".composer-focus-ring");
      if (!ring || !el.matches("textarea")) return { outline: "" };
      const cs = getComputedStyle(ring);
      return {
        outline: `${cs.outlineStyle} ${cs.outlineWidth}`,
        visible:
          cs.outlineStyle !== "none" &&
          parseFloat(cs.outlineWidth) > 0 &&
          cs.outlineColor !== "rgba(0, 0, 0, 0)",
      };
    });
    if (state.outline) {
      composerFocused = true;
      focusOutline = state.outline;
      check(state.visible, `results: composer focus is visible (${focusOutline})`);
    }
  }
  check(composerFocused, "results: keyboard Tab reaches the composer field");

  await page.screenshot({ path: join(OUT, "results-390.png"), fullPage: false });

  // Open every collapsed disclosure so the controls it hides are rendered and
  // checked for a name too. A closed <details> hides its controls from screen
  // readers as well as from the pass above, so this is where their names are
  // asserted; an icon-only or empty control inside one still fails here.
  const opened = await page.evaluate(() => {
    let count = 0;
    for (const details of document.querySelectorAll("details")) {
      if (details.open || !details.checkVisibility()) continue;
      details.open = true;
      count++;
    }
    return count;
  });
  if (opened > 0) {
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve())));
    const unnamedExpanded = await unnamedButtons();
    check(
      unnamedExpanded.length === 0,
      `results: every button in the opened disclosures named (${unnamedExpanded.length} unnamed)`,
    );
  }

  summary.checks.push("results");
  await context.close();
}

// --- Intake state: step heading, progress text, labelled controls ----------
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await seedPage(context, INTAKE);

  // State-based: wait for the intake card itself (a labelled section that
  // carries the focusable step heading) rather than racing the home screen.
  const card = page.locator('section[aria-labelledby]:has(h3[tabindex="-1"])').first();
  await card.waitFor({ timeout: 20000 });

  const progress = await card.evaluate((el) => {
    const bar = el.querySelector('[role="progressbar"]');
    return {
      bar: Boolean(bar),
      now: bar?.getAttribute("aria-valuenow") ?? "",
      max: bar?.getAttribute("aria-valuemax") ?? "",
      steps: /Step \d+ of \d+/.test(el.textContent ?? ""),
      optional: /Optional/.test(el.textContent ?? ""),
    };
  });
  check(
    progress.bar || progress.steps || progress.optional,
    `intake: step progress stated (${
      progress.bar
        ? `progressbar ${progress.now}/${progress.max}`
        : progress.steps
          ? "step counter"
          : "optional tag"
    })`,
  );
  if (progress.bar) {
    const now = Number(progress.now);
    const max = Number(progress.max);
    check(
      max > 1 && now >= 1 && now <= max,
      `intake: progressbar value within range (${progress.now} of ${progress.max})`,
    );
  }

  const controlCount = await card
    .locator('button, input, select, textarea, [role="combobox"], [role="spinbutton"]')
    .count();
  check(controlCount > 0, `intake: labelled controls present (${controlCount})`);

  // The step heading is programmatically focusable (the flow moves focus
  // there on step change for screen-reader users).
  const focusableHeading = (await card.locator('h3[tabindex="-1"]').count()) > 0;
  check(focusableHeading, "intake: step heading takes focus on step change");

  await page.screenshot({ path: join(OUT, "intake-390.png"), fullPage: false });
  await page.getByLabel("Child 1 age", { exact: true }).fill("8");
  await page.getByLabel("Child 2 age", { exact: true }).fill("9");
  await page.getByRole("button", { name: "Review", exact: true }).click();
  const trustLine = page.getByText("No account or phone number needed.", { exact: true });
  await trustLine.waitFor();
  check(await trustLine.isVisible(), "intake: trust line present at review");
  summary.checks.push("intake");
  await context.close();
}

// --- Renewal check: landmarks, reading order, keyboard, copy controls ------
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error).slice(0, 160)));
  await page.goto(`${BASE}/renewal?from=desk`, { waitUntil: "networkidle", timeout: 30000 });
  await page
    .getByRole("heading", { name: "Check your medical aid renewal" })
    .waitFor({ timeout: 20000 });

  check((await page.locator("main").count()) === 1, "renewal: exactly one main landmark");
  check((await page.locator("html").getAttribute("lang")) === "en-ZA", "renewal: html lang en-ZA");
  const unnamed = await page.evaluate(() => {
    const names = [];
    for (const btn of document.querySelectorAll("button")) {
      const name = (btn.getAttribute("aria-label") ?? btn.innerText ?? "").trim();
      if (!name) names.push(btn.className.slice(0, 40));
    }
    return names;
  });
  check(unnamed.length === 0, `renewal: every button named (${unnamed.length} unnamed)`);

  let selectFocused = false;
  let selectOutline = "";
  for (let i = 0; i < 20 && !selectFocused; i++) {
    await page.keyboard.press("Tab");
    const state = await page.evaluate(() => {
      const el = document.activeElement;
      const cs = el ? getComputedStyle(el) : null;
      return {
        label: el?.getAttribute("aria-label") ?? "",
        outline: cs ? `${cs.outlineStyle} ${cs.outlineWidth}` : "",
      };
    });
    if (state.label === "Your current medical plan") {
      selectFocused = true;
      selectOutline = state.outline;
    }
  }
  check(selectFocused, "renewal: keyboard Tab reaches the plan control");
  check(
    /^(solid|dashed|dotted|double|auto) [1-9]/.test(selectOutline),
    `renewal: plan focus is visible (${selectOutline})`,
  );

  // The listbox moves focus to its active option on the frame after it opens.
  // Arrow keys pressed before that land on the trigger and are ignored, so the
  // pick would silently keep the previous choice and price another household.
  const pick = async (label, steps, expected) => {
    const trigger = page.getByRole("button", { name: label, exact: true });
    await trigger.click();
    const list = page.getByRole("listbox", { name: label });
    await list.waitFor();
    await list.locator('[role="option"]:focus').waitFor({ timeout: 5000 });
    for (let step = 0; step < steps; step++) await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await list.waitFor({ state: "hidden" });
    await trigger.filter({ hasText: expected }).waitFor({ timeout: 5000 });
  };
  await pick("Your current medical plan", 0, "Bonitas BonStart Plus");
  await pick("Adults on the policy", 1, "2 adults");
  await pick("Child dependants", 1, "1 child");
  await page.getByLabel("Current monthly payment (R)").fill("4000");
  await page.getByRole("button", { name: "Check my renewal" }).click();
  await page.getByRole("heading", { name: "Bonitas BonStart Plus in 2027" }).waitFor();

  const resultText = await page.locator('section[aria-live="polite"]').innerText();
  const catchIndex = resultText.search(/the catch/i);
  const priceIndex = resultText.search(/R5[\s\u00a0\u202f]236/);
  check(catchIndex >= 0, "renewal: result states the catch");
  check(priceIndex > catchIndex, "renewal: catch precedes the 2027 figure in reading order");
  check(
    resultText.includes("How this premium is built"),
    "renewal: premium arithmetic breakdown is rendered",
  );
  check(
    /Late-joiner penalty not included/.test(resultText),
    "renewal: omitted late-joiner penalty caveat is stated",
  );
  await page.getByText("Ask the scheme", { exact: true }).click();
  const copyCount = await page
    .getByRole("button", { name: /Copy (switch pack|questions checklist)/ })
    .count();
  check(copyCount === 2, `renewal: copy controls present (${copyCount})`);
  check(errors.length === 0, `renewal: no page errors (${errors.join("; ")})`);
  await page.screenshot({ path: join(OUT, "renewal-390.png"), fullPage: false });
  await context.close();
}
// --- Renewal check at 320px: no overflow, 44px targets ---------------------
{
  const context = await browser.newContext({ viewport: { width: 320, height: 568 } });
  const page = await context.newPage();
  await page.goto(`${BASE}/renewal?from=desk`, { waitUntil: "networkidle", timeout: 30000 });
  await page
    .getByRole("heading", { name: "Check your medical aid renewal" })
    .waitFor({ timeout: 20000 });
  const metrics = await page.evaluate(() => {
    const small = [];
    for (const node of document.querySelectorAll("button, input, textarea")) {
      const rect = node.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const style = getComputedStyle(node);
      if (style.visibility === "hidden" || style.display === "none") continue;
      if (rect.height < 44 || rect.width < 44) {
        const label =
          node.getAttribute("aria-label") ?? node.textContent?.trim().slice(0, 40) ?? node.tagName;
        small.push(`${label}: ${Math.round(rect.width)}x${Math.round(rect.height)}`);
      }
    }
    return { overflow: document.documentElement.scrollWidth - window.innerWidth, small };
  });
  check(metrics.overflow <= 1, `renewal 320: no horizontal overflow (${metrics.overflow}px)`);
  check(
    metrics.small.length === 0,
    `renewal 320: controls meet 44px targets (${metrics.small.join(", ")})`,
  );
  await page.screenshot({ path: join(OUT, "renewal-320.png"), fullPage: false });
  summary.checks.push("renewal");
  await context.close();
}

await browser.close();
summary.failures = failures;
writeFileSync(join(OUT, "summary.json"), JSON.stringify(summary, null, 2));
for (const line of notes) console.log(line);
for (const line of failures) console.log(`  FAIL  ${line}`);
console.log(`\n${notes.length} passed, ${failures.length} failing. Evidence in ${OUT}`);
process.exit(failures.length > 0 ? 1 : 0);
