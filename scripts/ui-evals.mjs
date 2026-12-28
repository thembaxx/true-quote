// Browser UX eval: every reader-facing capability, on a running server,
// seeded with the deterministic fixtures so no model is called and no spend
// happens. Complements the text checks (pnpm check) and the focused audits
// (visual:audit, accessibility:audit) with one end-to-end pass over the whole
// product: entry, onboarding, results, cards, sheet, local follow-ups,
// decisions, intake, saved quotes, offline, themes, reduced motion, tap
// targets, type floor and contrast in both themes.
//
// Run against a dev or production server:
//   EVAL_BASE_URL=http://localhost:3000 pnpm eval:ui
// (or set BASE_URL; default http://localhost:3000).
//
// Evidence screenshots go to the system temp folder (never the repo).

import { mkdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const BASE = (process.env.EVAL_BASE_URL ?? process.env.BASE_URL ?? "http://localhost:3000").replace(
  /\/$/,
  "",
);

const MEDICAL = JSON.parse(readFileSync("tests/fixtures/medical-transcript.json", "utf8"));
const INTAKE = JSON.parse(readFileSync("tests/fixtures/intake-transcript.json", "utf8"));

/**
 * A copy whose chat and message ids are unique per run, so a turn recorded in
 * the server journal by an earlier test or manual session can never make a
 * seeded turn look journalled (the shortlist gate must see an unknown turn).
 */
let seedCounter = 0;
function freshTranscript(fixture) {
  seedCounter += 1;
  const tag = `eval-${Date.now().toString(36)}-${seedCounter.toString(36)}`;
  const clone = JSON.parse(JSON.stringify(fixture));
  clone.chatId = tag;
  clone.messages = clone.messages.map((message, index) => ({
    ...message,
    id: `${tag}-m${index}`,
  }));
  return clone;
}
const OUT = process.env.EVAL_OUT ?? join(tmpdir(), "quotedesk-evals");
mkdirSync(OUT, { recursive: true });

let passed = 0;
let failed = 0;
const failures = [];
const info = [];

function check(condition, name, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`  PASS ${name}${detail ? ` (${detail})` : ""}`);
  } else {
    failed += 1;
    const line = `${name}${detail ? ` (${detail})` : ""}`;
    failures.push(line);
    console.log(`  FAIL ${line}`);
  }
}

function note(location, text) {
  info.push(`  note  ${location}: ${text}`);
}

function section(title) {
  console.log(`\n${title}`);
}

/** Run one named section; an unexpected throw is a failed check, not a crash. */
async function runSection(title, fn) {
  section(title);
  const failedBefore = failed;
  try {
    await fn();
  } catch (error) {
    const stack = String(error.stack ?? error);
    const here = /ui-evals\.mjs:(\d+):\d+/.exec(stack)?.[1];
    const message = String(error.message ?? error)
      .split("\n")[0]
      .slice(0, 120);
    check(
      false,
      `${title}: completed without throwing`,
      `${message}${here ? ` (line ${here})` : ""}`,
    );
  }
  if (failed === failedBefore) {
    // Section passed or only held checks; nothing extra to print.
  }
}

async function poll(fn, timeout = 15000, interval = 150) {
  const end = Date.now() + timeout;
  for (;;) {
    try {
      if (await fn()) return true;
    } catch {
      // Element not there yet.
    }
    if (Date.now() > end) return false;
    await new Promise((resolve) => setTimeout(resolve, interval));
  }
}

async function launchPage(browser, options = {}) {
  const { width = 390, height = 844, theme, reducedMotion = "no-preference", storage } = options;
  const context = await browser.newContext({
    viewport: { width, height },
    reducedMotion,
    colorScheme: theme === "dark" ? "dark" : "light",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  page.setDefaultNavigationTimeout(30000);
  const errors = [];
  const requests = [];
  page.on("pageerror", (error) => errors.push(String(error).slice(0, 200)));
  page.on("request", (request) => {
    // Journal resume is a replay, not a model call: count only the POST that
    // can reach the model.
    try {
      const url = new URL(request.url());
      if (request.method() === "POST" && url.pathname === "/api/generate-ui") {
        requests.push(request.url());
      }
    } catch {
      // Ignore non-URL requests.
    }
  });
  if (theme || storage) {
    await page.addInitScript(
      ({ themeValue, stored }) => {
        try {
          if (themeValue) localStorage.setItem("truequote.theme", themeValue);
          if (stored) {
            for (const [key, value] of Object.entries(stored)) localStorage.setItem(key, value);
          }
        } catch {
          // Storage is optional for these seeds.
        }
      },
      {
        themeValue: theme,
        stored: storage
          ? Object.fromEntries(
              Object.entries(storage).map(([key, value]) => [
                key,
                typeof value === "string" ? value : JSON.stringify(value),
              ]),
            )
          : undefined,
      },
    );
  }
  return { context, page, errors, requests };
}

/** Seed a transcript through sessionStorage once, then reload like a return visit. */
async function openSeeded(page, transcript) {
  await page.goto(`${BASE}/app`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await deskReady(page);
  await page.evaluate((seed) => {
    sessionStorage.setItem("truequote.chat", seed.chatId);
    sessionStorage.setItem(`truequote.messages.${seed.chatId}`, JSON.stringify(seed.messages));
  }, transcript);
  await page.reload({ waitUntil: "domcontentloaded", timeout: 30000 });
}

async function settle(page, ms = 300) {
  await page.waitForTimeout(ms);
}

/**
 * Waits until the desk is interactive on "/app": the launch splash (rendered
 * until the chat id mints) is gone and IntentBar has mounted. Keyboard and
 * click steps run after this, so they cannot land on the server HTML that
 * hydration then replaces. Silently gives up on pages without a composer.
 */
async function deskReady(page) {
  await page
    .waitForFunction(
      () =>
        performance.getEntriesByName("quotedesk.editable").length > 0 &&
        !document.querySelector(".launch-mark"),
      undefined,
      { timeout: 30000 },
    )
    .catch(() => {});
}

/**
 * The skip link streams inside the page's Suspense payload, and when React
 * hydrates that boundary it hides the content with `display: none !important`
 * before revealing it. A Tab pressed inside that window lands on nothing and
 * the Enter after it goes nowhere, so wait until the link is in the live tree
 * and stays rendered across a short settle before tabbing to it.
 */
async function skipLinkReady(page) {
  const ready = () =>
    page.evaluate(() => {
      const link = document.querySelector('a[href="#main"]');
      if (!link || link.closest("[hidden]")) return false;
      const box = link.getBoundingClientRect();
      return getComputedStyle(link).display !== "none" && box.width > 0 && box.height > 0;
    });
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await poll(ready, 8000, 50);
    await settle(page, 150);
    if (await ready()) return;
  }
}

async function bodyText(page) {
  return page.locator("body").innerText();
}

async function overflowPx(page) {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

async function smallTextFailures(page) {
  return page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll("body *")) {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 2 || rect.height <= 2) continue;
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      if (el.closest('[aria-hidden="true"]')) continue;
      if (Number.parseFloat(style.fontSize) >= 13) continue;
      const text = [...el.childNodes]
        .filter((node) => node.nodeType === 3)
        .map((node) => node.textContent.trim())
        .join(" ")
        .trim();
      if (!text) continue;
      out.push(`${el.tagName.toLowerCase()} "${text.slice(0, 36)}" ${style.fontSize}`);
      if (out.length >= 6) break;
    }
    return out;
  });
}

async function smallTapTargets(page) {
  return page.evaluate(() => {
    const out = [];
    const selector =
      'button, input:not([type="hidden"]), select, textarea, [role="button"], [role="radio"], [role="switch"]';
    for (const el of document.querySelectorAll(selector)) {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      if (el.closest('[aria-hidden="true"]') || el.classList.contains("sr-only")) continue;
      if (rect.bottom < 0 || rect.top > window.innerHeight) continue;
      if (rect.height >= 43.5 && rect.width >= 43.5) continue;
      const name =
        el.getAttribute("aria-label") ??
        (el.innerText ?? "").trim().slice(0, 36) ??
        el.getAttribute("placeholder") ??
        el.tagName.toLowerCase();
      out.push(
        `${el.tagName.toLowerCase()} "${name}" ${Math.round(rect.width)}x${Math.round(rect.height)}`,
      );
      if (out.length >= 10) break;
    }
    return out;
  });
}

async function contrastFailures(page) {
  return page.evaluate(() => {
    const parse = (value) => {
      const match = value.match(/rgba?\(([^)]+)\)/);
      if (!match) return null;
      const parts = match[1].split(/[, ]+/).filter(Boolean).map(Number);
      if (parts.length < 3 || parts.some((n) => Number.isNaN(n))) return null;
      return { r: parts[0], g: parts[1], b: parts[2], a: parts[3] ?? 1 };
    };
    const blend = (fg, bg) => ({
      r: fg.r * fg.a + bg.r * (1 - fg.a),
      g: fg.g * fg.a + bg.g * (1 - fg.a),
      b: fg.b * fg.a + bg.b * (1 - fg.a),
      a: 1,
    });
    const linear = (c) => {
      const v = c / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    const luminance = (c) => 0.2126 * linear(c.r) + 0.7152 * linear(c.g) + 0.0722 * linear(c.b);
    const ratio = (a, b) => {
      const la = luminance(a);
      const lb = luminance(b);
      return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    };
    const out = [];
    for (const el of document.querySelectorAll("body *")) {
      if (
        [
          "SCRIPT",
          "STYLE",
          "NOSCRIPT",
          "OPTION",
          "INPUT",
          "TEXTAREA",
          "SELECT",
          "SVG",
          "PATH",
        ].includes(el.tagName)
      )
        continue;
      if (el.closest('[aria-hidden="true"]')) continue;
      if (el.classList.contains("sr-only")) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 4 || rect.height <= 4) continue;
      const text = [...el.childNodes]
        .filter((node) => node.nodeType === 3)
        .map((node) => node.textContent.trim())
        .join(" ")
        .trim();
      if (!text) continue;
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      if (el.closest("button[disabled], [aria-disabled='true']")) continue;
      let opacity = 1;
      let node = el;
      while (node && node !== document.documentElement) {
        opacity *= Number(getComputedStyle(node).opacity || 1);
        node = node.parentElement;
      }
      if (opacity < 0.99) continue;
      let bg = null;
      let skipped = false;
      // A painted indicator behind the label (segmented controls and filter
      // pills draw the fill as an absolutely positioned sibling) is the real
      // background. Check relatives before walking ancestors.
      {
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        let cursor = el;
        for (let depth = 0; depth < 4 && cursor && cursor !== document.body; depth += 1) {
          const parent = cursor.parentElement;
          if (!parent) break;
          for (const sibling of parent.children) {
            if (sibling === cursor) continue;
            const ss = getComputedStyle(sibling);
            if (ss.position !== "absolute" || ss.display === "none") continue;
            const sr = sibling.getBoundingClientRect();
            if (sr.width <= 4 || sr.height <= 4) continue;
            if (cx < sr.left || cx > sr.right || cy < sr.top || cy > sr.bottom) continue;
            const candidate = parse(ss.backgroundColor);
            if (candidate && candidate.a >= 0.99) {
              bg = candidate;
              break;
            }
          }
          if (bg) break;
          cursor = parent;
        }
      }
      node = el;
      while (!bg && node && node !== document.documentElement) {
        const s = getComputedStyle(node);
        if (s.backgroundImage && s.backgroundImage !== "none") {
          skipped = true;
          break;
        }
        const candidate = parse(s.backgroundColor);
        if (candidate && candidate.a >= 0.99) {
          bg = candidate;
          break;
        }
        node = node.parentElement;
      }
      if (skipped) continue;
      if (!bg) bg = { r: 255, g: 255, b: 255, a: 1 };
      const fgRaw = parse(style.color);
      if (!fgRaw) continue;
      const fg = fgRaw.a < 0.99 ? blend(fgRaw, bg) : fgRaw;
      const size = Number.parseFloat(style.fontSize);
      const weight = Number(style.fontWeight) || 400;
      // The desk holds its tokens to WCAG AAA (1.4.6): 7:1 for body text,
      // 4.5:1 for large text. The rendered CSS is checked, not the token table.
      const large = size >= 24 || (size >= 18.66 && weight >= 700);
      const threshold = large ? 4.5 : 7;
      const measured = ratio(fg, bg);
      if (measured + 0.01 < threshold) {
        out.push(
          `${el.tagName.toLowerCase()} "${text.slice(0, 32)}" ${measured.toFixed(2)}:1 (${style.color} on rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)}))`,
        );
        if (out.length >= 8) break;
      }
    }
    return out;
  });
}

/* ------------------------------------------------------------------ */
/* Browser launch                                                      */
/* ------------------------------------------------------------------ */

const browser = await chromium.launch();

try {
  /* ------------------------------------------------------------------ */
  /* 1. Public pages: structure, overflow, type floor                    */
  /* ------------------------------------------------------------------ */

  await runSection("Public pages (390 and 1440)", async () => {
    for (const width of [390, 1440]) {
      for (const path of ["/", "/app", "/help", "/privacy", "/data-usage", "/accessibility"]) {
        const { context, page, errors } = await launchPage(browser, { width, height: 900 });
        const response = await page.goto(BASE + path, {
          waitUntil: "domcontentloaded",
          timeout: 30000,
        });
        await poll(
          () =>
            page
              .locator("main")
              .count()
              .then((n) => n > 0),
          8000,
        );
        await settle(page, 350);
        const where = `${path} @ ${width}`;
        const html = await page.evaluate(() => ({
          lang: document.documentElement.lang,
          mains: document.querySelectorAll("main").length,
          h1s: document.querySelectorAll("h1").length,
          skip: Boolean(
            [...document.querySelectorAll("a")].find((a) => /skip/i.test(a.textContent ?? "")),
          ),
        }));
        check(response?.status() === 200, `${where}: status 200`, `status ${response?.status()}`);
        check(html.mains === 1, `${where}: one main landmark`, `${html.mains}`);
        check(html.h1s === 1, `${where}: one h1`, `${html.h1s}`);
        check(html.lang === "en-ZA", `${where}: lang en-ZA`, html.lang);
        if (path === "/") check(html.skip, `${where}: skip link present`);
        const overflow = await overflowPx(page);
        check(overflow <= 1, `${where}: no horizontal overflow`, `${overflow}px`);
        const small = await smallTextFailures(page);
        check(small.length === 0, `${where}: no text under 13px`, small.join("; "));
        check(errors.length === 0, `${where}: no page errors`, errors.join("; "));
        await context.close();
      }
    }

    {
      const { context, page, errors } = await launchPage(browser, { width: 390, height: 844 });
      const response = await page.goto(`${BASE}/no-such-page-eval`, {
        waitUntil: "domcontentloaded",
      });
      check(response?.status() === 404, "not-found: 404 status", `status ${response?.status()}`);
      await page.getByRole("heading", { name: /find this page/i }).waitFor({ timeout: 15000 });
      check(true, "not-found: recovery heading visible");
      const home = page.getByRole("link", { name: "Back to QuoteDesk" });
      check((await home.count()) > 0, "not-found: link back to desk");
      await home.click();
      await page
        .getByRole("heading", { name: /Compare costs and see the catch/i })
        .waitFor({ timeout: 20000 });
      check(true, "not-found: link returns to entry");
      check(errors.length === 0, "not-found: no page errors", errors.join("; "));
      await context.close();
    }
  });

  /* ------------------------------------------------------------------ */
  /* 2. Entry surface and composer                                       */
  /* ------------------------------------------------------------------ */

  await runSection("Entry and composer", async () => {
    {
      const { context, page, errors, requests } = await launchPage(browser, {
        width: 1440,
        height: 900,
      });
      await page.goto(`${BASE}/app`, { waitUntil: "domcontentloaded" });
      await deskReady(page);
      const heading = page.getByRole("heading", { name: /Compare costs and see the catch/i });
      await heading.waitFor({ timeout: 12000 });
      check(await heading.isVisible(), "entry: headline visible");
      const box = page.getByLabel("What are you comparing?");
      check(await box.isVisible(), "entry: composer labelled and visible");
      const send = page.getByRole("button", { name: "Send and compare" });
      check(await send.isDisabled(), "entry: send disabled while empty");
      const examples = page.getByRole("group", { name: "Example comparisons" });
      // Same mid-hydration window as the tile count below: poll instead of
      // reading visibility once.
      const examplesPresent = await poll(() => examples.isVisible().catch(() => false), 5000);
      check(examplesPresent, "entry: example group present");
      // A one-shot count caught the tree mid-hydration on CI: poll until the
      // tiles are all there instead of reading once.
      const exampleCount = await poll(
        () =>
          examples
            .getByRole("button")
            .count()
            .then((n) => n >= 3),
        5000,
      );
      check(
        exampleCount,
        "entry: at least three examples",
        `${await examples.getByRole("button").count()} tiles`,
      );

      await examples.getByRole("button", { name: "Medical aid" }).click();
      await poll(async () => /medical aid/i.test(await box.inputValue()), 5000);
      const value = await box.inputValue();
      check(/medical aid/i.test(value), "entry: example fills the composer", value.slice(0, 42));
      check(await send.isEnabled(), "entry: send enables after a fill");
      check((await heading.count()) > 0, "entry: fill never submits or navigates");
      check(requests.length === 0, "entry: example fill calls no API", `${requests.length} calls`);

      await box.fill("car cover for my car");
      await poll(
        () =>
          page.evaluate(
            () => sessionStorage.getItem("truequote.composer") === "car cover for my car",
          ),
        4000,
      );
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.getByLabel("What are you comparing?").waitFor({ timeout: 12000 });
      await deskReady(page);
      const draftBack = await poll(
        async () =>
          (await page.getByLabel("What are you comparing?").inputValue()) ===
          "car cover for my car",
        4000,
      );
      check(draftBack, "entry: unsent draft survives reload");
      const draftPrompt = await poll(
        () =>
          page
            .getByText("Draft restored from this tab. It was not sent.")
            .count()
            .then((n) => n > 0),
        3000,
      );
      check(draftPrompt, "entry: restored draft says it was not sent");
      if (draftPrompt) {
        await page.getByRole("button", { name: "Clear draft" }).click();
        const cleared = await poll(
          async () => (await page.getByLabel("What are you comparing?").inputValue()) === "",
          3000,
        );
        check(cleared, "entry: clear draft empties the composer");
        check(
          (await page.getByText("Draft restored from this tab. It was not sent.").count()) === 0,
          "entry: clear draft hides the restored prompt",
        );
        check(
          await page.evaluate(() => sessionStorage.getItem("truequote.composer") === null),
          "entry: clear draft clears saved draft storage",
        );
      }

      await context.setOffline(true);
      await page.evaluate(() => window.dispatchEvent(new Event("offline")));
      const offlineSeen = await poll(
        () =>
          page
            .getByText(/You.re offline/i)
            .count()
            .then((n) => n > 0),
        5000,
      );
      check(offlineSeen, "entry: offline banner appears");
      await context.setOffline(false);
      await page.evaluate(() => window.dispatchEvent(new Event("online")));
      const onlineBack = await poll(
        () =>
          page
            .getByText(/You.re offline/i)
            .count()
            .then((n) => n === 0),
        5000,
      );
      check(onlineBack, "entry: offline banner clears when back online");
      check(errors.length === 0, "entry: no page errors", errors.join("; "));

      // Skip link is first in the keyboard order and moves focus to main.
      await page.goto(`${BASE}/app`, { waitUntil: "domcontentloaded" });
      await heading.waitFor({ timeout: 12000 });
      // A focused link replaced by hydration never receives Enter.
      await deskReady(page);
      await skipLinkReady(page);
      await page.keyboard.press("Tab");
      const firstFocus = await page.evaluate(() => {
        const el = document.activeElement;
        return {
          tag: el?.tagName ?? "",
          text: (el?.textContent ?? "").trim(),
          href: el?.getAttribute("href") ?? "",
        };
      });
      check(
        firstFocus.tag === "A" && firstFocus.href === "#main" && /skip/i.test(firstFocus.text),
        "keyboard: skip link is the first tab stop",
        `${firstFocus.tag} ${firstFocus.href} ${firstFocus.text.slice(0, 40)}`,
      );
      await page.keyboard.press("Enter");
      await settle(page, 250);
      const afterSkip = await page.evaluate(() => ({
        hash: location.hash,
        id: document.activeElement?.id ?? "",
      }));
      check(
        afterSkip.hash === "#main" || afterSkip.id === "main",
        "keyboard: skip link moves to main",
        JSON.stringify(afterSkip),
      );
      await context.close();
    }
  });

  /* ------------------------------------------------------------------ */
  /* 3. Settings, appearance and onboarding                              */
  /* ------------------------------------------------------------------ */

  await runSection("Settings, appearance and onboarding", async () => {
    {
      const { context, page, errors, requests } = await launchPage(browser, {
        width: 390,
        height: 844,
      });
      await page.goto(`${BASE}/app`, { waitUntil: "domcontentloaded" });
      await page
        .getByRole("heading", { name: /Compare costs and see the catch/i })
        .waitFor({ timeout: 20000 });
      await page.waitForLoadState("networkidle").catch(() => {});
      // The heading can stream before the desk's click handlers hydrate.
      // Use the same interactive readiness signal as the other desk journeys.
      await deskReady(page);

      const openSettings = page.getByRole("button", { name: "Open settings and history" });
      await openSettings.click();
      const dialog = page.getByRole("dialog");
      await dialog.waitFor({ timeout: 25000 });
      check(await dialog.isVisible(), "settings: dialog opens");
      await page.screenshot({ path: join(OUT, "settings-390.png") });
      await page.getByRole("button", { name: "Settings", exact: true }).click();
      await page.getByRole("radio", { name: "Display" }).click();
      await dialog.getByRole("radio", { name: "Dark" }).click();
      check(
        (await page.evaluate(() => document.documentElement.dataset.theme)) === "dark",
        "theme: dark applies immediately",
      );
      await page.keyboard.press("Escape");
      const closed = await poll(
        () =>
          page
            .getByRole("dialog")
            .count()
            .then((n) => n === 0),
        4000,
      );
      check(closed, "settings: Escape closes the dialog");
      const focusReturned = await poll(
        () =>
          page.evaluate(
            () =>
              document.activeElement?.getAttribute("aria-label") === "Open settings and history",
          ),
        3000,
      );
      check(focusReturned, "settings: focus returns to the opener");

      await page.reload({ waitUntil: "domcontentloaded" });
      await page
        .getByRole("heading", { name: /Compare costs and see the catch/i })
        .waitFor({ timeout: 20000 });
      await page.waitForLoadState("networkidle").catch(() => {});
      check(
        (await page.evaluate(() => document.documentElement.dataset.theme)) === "dark",
        "theme: choice survives reload",
      );
      await page.screenshot({ path: join(OUT, "entry-dark-390.png") });

      // Back to light for the rest of this context.
      await deskReady(page);
      await page.getByRole("button", { name: "Open settings and history" }).click();
      await page.getByRole("button", { name: "Settings", exact: true }).click();
      await page.getByRole("radio", { name: "Display" }).click();
      await page.getByRole("dialog").getByRole("radio", { name: "Light" }).click();
      await page.keyboard.press("Escape");
      await poll(
        () =>
          page
            .getByRole("dialog")
            .count()
            .then((n) => n === 0),
        4000,
      );

      // Onboarding starts on request only and can be closed without any API call.
      await openSettings.click();
      await page.getByRole("button", { name: "Set comparison defaults" }).click();
      await page
        .getByRole("heading", { name: /What would you like to compare/i })
        .waitFor({ timeout: 25000 });
      check(true, "onboarding: opens on request");
      await page.getByRole("button", { name: /Medical aid/ }).click();
      await page.getByRole("button", { name: "Continue" }).click();
      await page
        .getByRole("heading", { name: /Which catch matters most/i })
        .waitFor({ timeout: 25000 });
      check(true, "onboarding: advances to priorities");
      await page.getByRole("button", { name: "Network hospital restrictions" }).click();
      await page.getByRole("button", { name: "Continue" }).click();
      await page.getByRole("heading", { name: "Check your details" }).waitFor({ timeout: 25000 });
      check(true, "onboarding: reaches the review step");
      const trustLine = await page.getByText(/Optional, kept on this device/).count();
      check(trustLine > 0, "onboarding: states the storage scope");
      await page.getByRole("button", { name: "Close setup" }).click();
      const onboardingClosed = await poll(
        () =>
          page
            .getByRole("heading", { name: "Check your details" })
            .count()
            .then((n) => n === 0),
        5000,
      );
      check(onboardingClosed, "onboarding: closes without sending");
      check(
        requests.length === 0,
        "onboarding: no model call before explicit send",
        `${requests.length} calls`,
      );
      check(errors.length === 0, "settings: no page errors", errors.join("; "));
      await context.close();
    }
  });

  /* ------------------------------------------------------------------ */
  /* 4. Seeded medical results: trust order, cards, sheets, follow-ups   */
  /* ------------------------------------------------------------------ */

  await runSection("Seeded medical results", async () => {
    {
      const { context, page, errors, requests } = await launchPage(browser, {
        width: 1440,
        height: 900,
      });
      await openSeeded(page, freshTranscript(MEDICAL));
      await page.getByRole("button", { name: "Compare annual costs for 5 plans" }).click();
      const deck = page.locator("[data-answer-comparison]");
      const firstCard = deck.locator("[data-deck-card]").first();
      await firstCard.waitFor({ timeout: 25000 });
      await settle(page, 500);
      check(
        requests.length === 0,
        "results: restored turn makes no model call",
        `${requests.length} calls`,
      );
      // The verification strip is now a button ("Sources and checks") that
      // opens a sheet stating how many figures were re-derived.
      await page.getByText("How this was priced", { exact: true }).click();
      const verification = page.getByRole("button", { name: "Sources and checks" }).first();
      check((await verification.count()) > 0, "results: source summary is present");
      let matchedFigures = false;
      if ((await verification.count()) > 0) {
        await verification.click();
        matchedFigures = await poll(
          () =>
            page
              .getByText(/\d+ figures? re-derived from \d+ tool results?\./i)
              .count()
              .then((n) => n > 0),
          8000,
        );
        await page.keyboard.press("Escape");
        await poll(
          () =>
            page
              .getByRole("dialog")
              .count()
              .then((n) => n === 0),
          4000,
        );
      }
      check(matchedFigures, "results: source summary reports matched figures");
      const cards = await deck.locator("[data-deck-card]").count();
      check(cards === 5, "results: priced cards render", `${cards} cards`);
      const cardText = await firstCard.innerText();
      const catchIndex = cardText.indexOf("The catch");
      const priceMatch = /R[\d\s]+/.exec(cardText);
      const priceIndex = priceMatch ? cardText.indexOf(priceMatch[0]) : -1;
      check(catchIndex >= 0, "results: first card leads with the catch label");
      check(priceIndex > catchIndex, "results: catch precedes the price in reading order");
      check(/Rate card|Indicative/.test(cardText), "results: provenance line present");
      const pageText = await bodyText(page);
      check(
        !/\bundefined\b/.test(pageText) && !/\bNaN\b/.test(pageText),
        "results: no undefined or NaN text",
      );
      const overflow = await overflowPx(page);
      check(overflow <= 1, "results desktop: no horizontal overflow", `${overflow}px`);

      // Price period: monthly -> annual changes the short-answer hero figure to
      // the yearly total and names the care gap it includes.
      const inline = page.locator("[data-inline-result]");
      const heroFigure = inline.locator("[data-inline-figure] .figure");
      const monthlyDigits = Number((await heroFigure.innerText()).replace(/[^\d]/g, "")) || 0;
      await inline.getByText("Estimate a year of costs").click();
      await inline.getByRole("radio", { name: "Annual" }).click();
      const annualShown = await poll(async () => {
        const next = Number((await heroFigure.innerText()).replace(/[^\d]/g, "")) || 0;
        return next > monthlyDigits * 10;
      }, 6000);
      const annualDigits = Number((await heroFigure.innerText()).replace(/[^\d]/g, "")) || 0;
      const inlineText = await inline.innerText();
      check(
        annualShown,
        "results: annual toggle shows the yearly figure",
        `${monthlyDigits} -> ${annualDigits}`,
      );
      check(
        /\/\s*year/.test(inlineText),
        "results: annual view names the yearly unit",
        "year unit",
      );
      check(
        /expected care/i.test(inlineText),
        "results: annual view names the care gap it includes",
        "care gap",
      );
      await inline.getByRole("radio", { name: "Monthly" }).click();
      await poll(
        async () => (await heroFigure.innerText()).replace(/[^\d]/g, "") === String(monthlyDigits),
        4000,
      );
      const catches = await deck.locator("[data-deck-card] [data-card-catch]").count();
      check(catches === 5, "results: each compared plan carries its catch", String(catches));
      await page.screenshot({ path: join(OUT, "results-desktop.png") });

      // Detail sheet: catch, source, focus restore.
      const details = page.getByRole("button", { name: /View details for .*Bonitas/i }).first();
      await details.click();
      const sheet = page.getByRole("dialog");
      await sheet.waitFor({ timeout: 15000 });
      const sheetText = await sheet.innerText();
      check(sheetText.includes("The catch"), "sheet: carries the catch");
      check(/rate card|rate table|indicative/i.test(sheetText), "sheet: carries provenance");
      check(
        (await sheet.getByRole("button", { name: /Review offer/i }).count()) > 0,
        "sheet: shortlist action present",
      );
      await sheet.getByText("Why this price?").click();
      const whyText = await sheet.innerText();
      check(
        whyText.includes("Publisher") &&
          whyText.includes("Effective") &&
          whyText.includes("Version") &&
          whyText.includes("The rate-table row behind every figure"),
        "sheet: why this price opens the exact rate-row trail",
      );
      await sheet.getByText("What this does not confirm").click();
      const gapsText = await sheet.innerText();
      check(
        gapsText.includes("Hospital network membership"),
        "sheet: known gaps name what the tables cannot confirm",
      );
      await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
      await sheet.getByRole("button", { name: "Copy plan summary" }).click();
      const copiedStatus = await poll(
        () =>
          sheet
            .getByText(/Summary copied\. Private notes and household details are not included\./)
            .count()
            .then((n) => n > 0),
        4000,
      );
      check(copiedStatus, "sheet: copy plan summary confirms what is excluded");
      if (copiedStatus) {
        let copied = "";
        try {
          copied = await page.evaluate(() => navigator.clipboard.readText());
        } catch {
          copied = "";
        }
        if (copied) {
          check(copied.includes("The catch:"), "sheet: copied summary leads with the catch");
          check(
            !/SECRET|Private note|childAges/.test(copied),
            "sheet: copied summary drops private fields",
          );
        }
      }
      await page.keyboard.press("Escape");
      const sheetClosed = await poll(
        () =>
          page
            .getByRole("dialog")
            .count()
            .then((n) => n === 0),
        4000,
      );
      check(sheetClosed, "sheet: Escape closes");
      const focusOnCard = await poll(
        () =>
          page.evaluate(() =>
            (document.activeElement?.getAttribute("aria-label") ?? "").includes("View details for"),
          ),
        3000,
      );
      check(focusOnCard, "sheet: focus returns to the card button");

      // Unjournalled turn cannot lock: the server refusal is shown, no decision minted.
      await details.click();
      await sheet.waitFor({ timeout: 15000 });
      await sheet.getByRole("button", { name: /Review offer for/i }).click();
      const refusal = await poll(
        async () =>
          /not on the server record|did not approve|nothing was (locked|recorded)/i.test(
            await bodyText(page),
          ),
        10000,
      );
      check(refusal, "shortlist gate: unjournalled turn is refused with visible copy");
      await poll(
        () =>
          page
            .getByText(/Policy reference/i)
            .count()
            .then((n) => n === 0),
        500,
      );
      check(
        (await page.getByText(/Policy reference/i).count()) === 0,
        "shortlist gate: no reference is issued",
      );
      await page.keyboard.press("Escape");
      await poll(
        () =>
          page
            .getByRole("dialog")
            .count()
            .then((n) => n === 0),
        5000,
      );

      // Local catch follow-up: answer from the recorded turn, zero model calls.
      const beforeCalls = requests.length;
      await details.click();
      await sheet.waitFor({ timeout: 15000 });
      await sheet.getByRole("button", { name: "Ask about this catch" }).click();
      await page
        .getByRole("button", { name: "Remove reply reference" })
        .waitFor({ timeout: 10000 });
      const composer = page.getByLabel("Ask a follow-up");
      const composerFocused = await poll(
        () => page.evaluate(() => document.activeElement?.id === "intent"),
        3000,
      );
      check(composerFocused, "reply reference: composer takes focus");
      await composer.fill("Why would I pay that?");
      await page.getByRole("button", { name: "Send and compare" }).click();
      await page.getByText("Compare catches across options").waitFor({ timeout: 15000 });
      check(true, "local follow-up: catch comparison renders");
      check(
        requests.length === beforeCalls,
        "local follow-up: zero model calls",
        `${requests.length - beforeCalls} calls`,
      );
      await page.getByRole("button", { name: "Back to original answer", exact: true }).click();
      await settle(page, 400);
      check((await firstCard.count()) > 0, "local follow-up: back returns to the original card");

      // Hospital question: refusal with the provider question and no pricing.
      const beforeHospital = requests.length;
      await details.click();
      await sheet.waitFor({ timeout: 15000 });
      await sheet.getByRole("button", { name: "Ask about this catch" }).click();
      await composer.waitFor({ timeout: 10000 });
      await composer.fill("Is my hospital covered?");
      await page.getByRole("button", { name: "Send and compare" }).click();
      const networkRefusal = await poll(
        () =>
          page
            .getByText(/can.t confirm hospital membership/i)
            .count()
            .then((n) => n > 0),
        8000,
      );
      check(networkRefusal, "hospital question: refuses to invent network membership");
      check(
        (await page.getByRole("button", { name: "Copy provider question" }).count()) > 0,
        "hospital question: offers the provider question",
      );
      check(requests.length === beforeHospital, "hospital question: zero model calls");
      check(errors.length === 0, "results desktop: no page errors", errors.join("; "));
      await context.close();
    }
  });

  /* ------------------------------------------------------------------ */
  /* 5. GP scenario, review decision and report privacy                  */
  /* ------------------------------------------------------------------ */

  await runSection("GP scenario and decision review", async () => {
    {
      const { context, page, errors } = await launchPage(browser, { width: 320, height: 800 });
      await openSeeded(page, freshTranscript(MEDICAL));
      await page.locator('[data-surface="reply"]').first().waitFor({ timeout: 25000 });

      // Conversation tools: the phone trigger opens the menu and a prompt fills the draft.
      await page.getByRole("button", { name: "Open settings and history" }).click();
      await page.getByText("Conversation tools", { exact: true }).click();
      const toolsNav = page.getByRole("navigation", { name: "Conversation tools" });
      await toolsNav.waitFor({ timeout: 10000 });
      check(
        (await toolsNav.innerText()).includes("In this conversation"),
        "conversation tools: menu opens",
      );
      const suggestion = toolsNav
        .getByRole("button", { name: /Which co-payments should I plan for/i })
        .first();
      if ((await suggestion.count()) > 0) {
        await suggestion.click();
        const draft = page.getByLabel("Ask a follow-up");
        await poll(async () => (await draft.inputValue()).includes("co-payments"), 4000);
        check(
          (await draft.inputValue()).length > 0,
          "conversation tools: suggestion fills the draft",
        );
        await draft.fill("");
      } else {
        check(false, "conversation tools: suggestion available");
      }

      await page.getByText("More", { exact: true }).click();
      await page.getByText("Can GP visits change which plan costs less?").click();
      const visits = page
        .getByRole("region", { name: "GP scenario comparison" })
        .getByLabel("GP visits per year");
      await visits.waitFor({ timeout: 15000 });
      await visits.fill("7");
      await page.getByText("GP visits per year, 7").waitFor({ timeout: 10000 });
      check(true, "gp scenario: exact visit count updates");
      await page.getByLabel("Scenario name").fill("Winter visits");
      await page.getByRole("button", { name: "Keep scenario" }).click();
      await page.getByText(/Saved on this device|Saved in this tab/).waitFor({ timeout: 10000 });
      check(true, "gp scenario: kept with stated scope");
      check((await overflowPx(page)) <= 1, "gp scenario: no overflow at 320");

      await page.getByText("Review decision", { exact: true }).click();
      const note = page.getByText(/^Private note, /).first();
      await note.waitFor({ timeout: 15000 });
      await note.click();
      await page
        .getByLabel(/^Note for/)
        .first()
        .fill("Personal reminder");
      const storedBefore = await page.evaluate(() =>
        Object.entries(localStorage).map(([key, value]) => ({ key, value: String(value) })),
      );
      check(
        !storedBefore.some((entry) => /Personal reminder/.test(entry.value)),
        "privacy: private note stays out of device-wide storage before an explicit save",
      );
      check(
        !storedBefore.some(
          (entry) =>
            entry.key.startsWith("truequote.checks") && /Personal reminder/.test(entry.value),
        ),
        "privacy: saved-check storage holds no private note",
      );
      await page.getByRole("button", { name: "Save decision" }).click();
      await page.getByText("Decision saved on this device.").waitFor({ timeout: 10000 });
      check(true, "decision: private note saves");

      await page.reload({ waitUntil: "domcontentloaded" });
      await page.getByText("More", { exact: true }).click();
      await page.getByText("Review decision", { exact: true }).click();
      await page
        .getByText(/^Private note, /)
        .first()
        .click();
      const keptNote = await poll(
        async () =>
          (await page
            .getByLabel(/^Note for/)
            .first()
            .inputValue()) === "Personal reminder",
        5000,
      );
      check(keptNote, "decision: private note survives reload");
      await page.getByRole("button", { name: "Preview report" }).click();
      const preview = page.getByLabel("Report preview");
      const reportText = await preview.inputValue();
      check(
        reportText.includes("What to watch for"),
        "report: preview carries the watch-for section",
      );
      check(!/Personal reminder/.test(reportText), "report: private note excluded");
      check(!/2 adults|2 children|childAges/.test(reportText), "report: household inputs excluded");
      check((await overflowPx(page)) <= 1, "decision: no overflow at 320");
      check(errors.length === 0, "decision: no page errors", errors.join("; "));
      await context.close();
    }
  });

  /* ------------------------------------------------------------------ */
  /* 5b. Keyboard-only journey through details, review and save          */
  /* ------------------------------------------------------------------ */

  await runSection("Keyboard-only journey", async () => {
    {
      const { context, page, errors, requests } = await launchPage(browser, {
        width: 390,
        height: 844,
      });
      await openSeeded(page, freshTranscript(MEDICAL));
      await page.locator('[data-surface="reply"]').first().waitFor({ timeout: 25000 });

      const tabTo = async (matches, limit = 180) => {
        for (let step = 0; step < limit; step += 1) {
          await page.keyboard.press("Tab");
          const hit = await page.evaluate(matches);
          if (hit) return true;
        }
        return false;
      };

      const reachedComparison = await tabTo(() =>
        document.activeElement?.hasAttribute("data-primary-action"),
      );
      check(reachedComparison, "keyboard: Tab reaches full comparison");
      if (reachedComparison) await page.keyboard.press("Enter");
      const reachedDetails = await tabTo(() => {
        const label = document.activeElement?.getAttribute("aria-label") ?? "";
        return /^View details for .*Bonitas/.test(label);
      });
      check(reachedDetails, "keyboard: Tab reaches View details");
      if (reachedDetails) {
        await page.keyboard.press("Enter");
        const sheet = page.getByRole("dialog");
        await sheet.waitFor({ timeout: 15000 });
        check(await sheet.isVisible(), "keyboard: Enter opens the details sheet");
        await page.keyboard.press("Escape");
        const closed = await poll(
          () =>
            page
              .getByRole("dialog")
              .count()
              .then((n) => n === 0),
          4000,
        );
        check(closed, "keyboard: Escape closes the sheet");
        const focusBack = await poll(
          () =>
            page.evaluate(() =>
              /^View details for .*Bonitas/.test(
                document.activeElement?.getAttribute("aria-label") ?? "",
              ),
            ),
          3000,
        );
        check(focusBack, "keyboard: focus returns to the details button");
      }

      const reachedTools = await tabTo(
        () => document.activeElement?.textContent?.trim() === "More",
      );
      check(reachedTools, "keyboard: Tab reaches comparison tools");
      if (reachedTools) await page.keyboard.press("Enter");
      const reachedReview = await tabTo(
        () => (document.activeElement?.textContent ?? "").trim() === "Review decision",
      );
      check(reachedReview, "keyboard: Tab reaches Review decision");
      if (reachedReview) {
        await page.keyboard.press("Enter");
        const reviewOpen = await poll(
          () =>
            page
              .getByText(/^Private note, /)
              .count()
              .then((n) => n > 0),
          5000,
        );
        check(reviewOpen, "keyboard: Enter opens decision review");
        const reachedSave = await tabTo(
          () => (document.activeElement?.textContent ?? "").trim() === "Save decision",
        );
        check(reachedSave, "keyboard: Tab reaches Save decision");
        if (reachedSave) {
          await page.keyboard.press("Enter");
          const saved = await poll(
            () =>
              page
                .getByText("Decision saved on this device.")
                .count()
                .then((n) => n > 0),
            5000,
          );
          check(saved, "keyboard: Enter saves the decision");
        }
      }
      check(
        requests.length === 0,
        "keyboard: journey makes no model call",
        `${requests.length} calls`,
      );
      check(errors.length === 0, "keyboard: no page errors", errors.join("; "));
      await context.close();
    }
  });

  /* ------------------------------------------------------------------ */
  /* 6. Compare shelf from a kept quote                                  */
  /* ------------------------------------------------------------------ */

  await runSection("Compare shelf", async () => {
    {
      const saved = [
        {
          productId: "bonstart-plus",
          category: "medical",
          provider: "Bonitas",
          name: "BonStart Plus",
          monthlyZar: 6201,
          savedAt: Date.now(),
          finePrintCatch: "Network GP visits cost R80 each; hospital admission has a co-payment.",
        },
      ];
      const { context, page, errors } = await launchPage(browser, {
        width: 390,
        height: 844,
        storage: { "truequote.saved": saved },
      });
      await openSeeded(page, freshTranscript(MEDICAL));
      await page.locator('[data-surface="reply"]').first().waitFor({ timeout: 25000 });
      const compare = page.getByRole("button", { name: /Compare 1 saved quote/i });
      await compare.waitFor({ timeout: 15000 });
      check(await compare.isVisible(), "shelf: header shows the kept count");
      await compare.click();
      const dialog = page.getByRole("dialog");
      await dialog.waitFor({ timeout: 15000 });
      const dialogText = (await dialog.innerText()).replace(/[\u00a0\u202f\u2009]/g, " ");
      check(
        dialogText.includes("Bonitas") && dialogText.includes("R6 201"),
        "shelf: kept quote and price render",
      );
      check(
        dialogText.includes("R80") || /catch/i.test(dialogText),
        "shelf: the catch travels with the row",
      );
      await page.keyboard.press("Escape");
      check(
        await poll(
          () =>
            page
              .getByRole("dialog")
              .count()
              .then((n) => n === 0),
          4000,
        ),
        "shelf: Escape closes",
      );
      check(errors.length === 0, "shelf: no page errors", errors.join("; "));
      await context.close();
    }

    {
      const now = Date.now();
      const quotes = [
        {
          productId: "bonitas-bonstart-plus",
          category: "medical",
          provider: "Bonitas",
          name: "BonStart Plus",
          monthlyZar: 6201,
          savedAt: now,
          finePrintCatch: "Network GP visits cost R80 each.",
          rateCardVersion: "old-version",
          effectiveFrom: "2020-01-01",
          evidence: { kind: "turn", turnId: "old-turn" },
        },
        {
          productId: "discovery-essential-smart",
          category: "medical",
          provider: "Discovery Health",
          name: "Essential Smart",
          monthlyZar: 5400,
          savedAt: now - 1000,
          finePrintCatch: "Network rules and co-payments apply.",
        },
      ];
      const { context, page, errors } = await launchPage(browser, {
        width: 390,
        height: 844,
        storage: { "truequote.saved": quotes },
      });
      await openSeeded(page, freshTranscript(MEDICAL));
      await page.locator('[data-surface="reply"]').first().waitFor({ timeout: 25000 });
      const compare = page.getByRole("button", { name: /Compare 2 saved quotes/i });
      await compare.waitFor({ timeout: 15000 });
      await compare.click();
      const dialog = page.getByRole("dialog");
      await dialog.waitFor({ timeout: 15000 });
      const dialogText = (await dialog.innerText()).replace(/[\u00a0\u202f\u2009]/g, " ");
      check(
        dialogText.includes("Figures checked"),
        "shelf: each saved quote shows when it was checked",
      );
      check(
        dialogText.includes("New rates are out since you saved this"),
        "shelf: an older rate snapshot is flagged",
      );
      await dialog.getByRole("button", { name: "Compare and keep one" }).click();
      const keepOne = dialog.getByRole("region", { name: "Keep one saved quote" });
      const keepRows = await keepOne.getByRole("listitem").count();
      const keepCatches = await keepOne.getByText(/^Catch:/).count();
      const keepButtons = await keepOne
        .getByRole("button", { name: /^Keep .* and remove the others$/ })
        .count();
      check(
        keepRows > 1 && keepCatches === keepRows && keepButtons === keepRows,
        "shelf: keep-one lists every saved quote with its catch",
        `${keepRows} rows, ${keepCatches} catches, ${keepButtons} buttons`,
      );
      await dialog
        .getByRole("button", { name: /Keep Bonitas BonStart Plus and remove the others/ })
        .click();
      const keptOne = await poll(
        async () => (await dialog.innerText()).includes("Removed 1 other quote from the shelf."),
        4000,
      );
      check(keptOne, "shelf: keep-one drops the other quote with a status message");
      const onlyOne = await poll(
        () =>
          dialog
            .getByText("Discovery Health", { exact: true })
            .count()
            .then((n) => n === 0),
        4000,
      );
      check(onlyOne, "shelf: kept-one removal leaves only the kept quote");
      await context.setOffline(true);
      await page.evaluate(() => window.dispatchEvent(new Event("offline")));
      const offlineShown = await poll(
        () =>
          dialog
            .getByText(/You are offline\. Saved quotes stay readable\./)
            .count()
            .then((n) => n > 0),
        4000,
      );
      check(offlineShown, "shelf: offline notice appears and quotes stay readable");
      const reopen = dialog.getByRole("button", { name: /Reopen/ });
      check(
        (await reopen.count()) === 0 || (await reopen.first().isDisabled()),
        "shelf: Reopen is disabled offline",
      );
      await context.setOffline(false);
      check(
        errors.length === 0,
        "shelf: keep-one and offline make no page errors",
        errors.join("; "),
      );
      await context.close();
    }
  });

  /* ------------------------------------------------------------------ */
  /* 6b. Saved checks menu fills the composer without a model call        */
  /* ------------------------------------------------------------------ */

  await runSection("Saved checks menu", async () => {
    {
      const checks = {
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
      };
      const { context, page, errors, requests } = await launchPage(browser, {
        width: 390,
        height: 844,
        storage: { "truequote.checks": checks },
      });
      await openSeeded(page, freshTranscript(MEDICAL));
      const composer = page.getByLabel("Ask a follow-up");
      await composer.waitFor({ timeout: 25000 });
      await page.getByRole("button", { name: "Composer options" }).click();
      await page.getByRole("button", { name: "Saved checks" }).click();
      await page.getByRole("menuitem", { name: /Medical aid for a year/ }).click();
      const filled = await poll(
        () =>
          composer
            .inputValue()
            .then((value) => value.startsWith("Price medical aid over twelve months")),
        5000,
      );
      check(filled, "saved check: the menu fills the composer for editing");
      check(
        requests.length === 0,
        "saved check: filling makes no model call",
        `${requests.length} calls`,
      );
      check(errors.length === 0, "saved check: no page errors", errors.join("; "));
      await context.close();
    }
  });

  /* ------------------------------------------------------------------ */
  /* 7. Seeded intake card                                               */
  /* ------------------------------------------------------------------ */

  await runSection("Seeded intake card", async () => {
    {
      const { context, page, errors, requests } = await launchPage(browser, {
        width: 320,
        height: 800,
      });
      await openSeeded(page, freshTranscript(INTAKE));
      await page.getByLabel("Child 1 age", { exact: true }).waitFor({ timeout: 25000 });
      const body = await bodyText(page);
      check(/Step \d of|Optional/.test(body), "intake: progress is stated");
      const firstAge = page.getByLabel("Child 1 age", { exact: true });
      const secondAge = page.getByLabel("Child 2 age", { exact: true });
      check(
        (await firstAge.count()) > 0 && (await secondAge.count()) > 0,
        "intake: child age fields are labelled",
      );
      await firstAge.fill("8");
      await secondAge.fill("9");
      const next = page.getByRole("button", { name: "Review", exact: true });
      check(await next.isEnabled(), "intake: valid ages enable review");
      await next.click();
      await page.getByText(/No account or phone number needed\./).waitFor({ timeout: 25000 });
      check(true, "intake: trust line present");
      const reviewVisible = await poll(
        () =>
          page
            .getByText("Already given")
            .count()
            .then((n) => n > 0),
        5000,
      );
      check(reviewVisible, "intake: review step summarises stated details");
      check(
        (await page.getByRole("button", { name: "Show prices" }).count()) > 0,
        "intake: submit stays the explicit final step",
      );
      check(
        requests.length === 0,
        "intake: no model call until submit",
        `${requests.length} calls`,
      );
      // The step change slides in from x: 22px; let it settle before measuring
      // the page width so a mid-transition frame is not read as overflow.
      await settle(page, 500);
      const intakeOverflow = await overflowPx(page);
      check(intakeOverflow <= 1, "intake: no overflow at 320", `${intakeOverflow}px`);
      check(errors.length === 0, "intake: no page errors", errors.join("; "));
      await context.close();
    }
  });

  /* ------------------------------------------------------------------ */
  /* 8. Mobile results surface: cards, deck, tap targets, type floor     */
  /* ------------------------------------------------------------------ */

  await runSection("Mobile results and design invariants", async () => {
    for (const theme of ["light", "dark"]) {
      const { context, page, errors } = await launchPage(browser, {
        width: 390,
        height: 844,
        theme,
      });
      await openSeeded(page, freshTranscript(MEDICAL));
      await page.locator('[data-surface="reply"]').first().waitFor({ timeout: 25000 });
      await settle(page, 600);
      const where = `results-${theme} @ 390`;
      check(
        (await page.evaluate(() => document.documentElement.dataset.theme)) === theme,
        `${where}: theme applied`,
      );
      const overflow = await overflowPx(page);
      check(overflow <= 1, `${where}: no horizontal overflow`, `${overflow}px`);
      const cardText = await page.locator('[data-surface="reply"]').first().innerText();
      check(cardText.includes("The catch"), `${where}: catch is on the card`);
      const small = await smallTextFailures(page);
      check(small.length === 0, `${where}: no text under 13px`, small.join("; "));
      const targets = await smallTapTargets(page);
      check(
        targets.length === 0,
        `${where}: interactive targets at least 44px`,
        targets.join("; "),
      );
      const contrast = await contrastFailures(page);
      check(
        contrast.length === 0,
        `${where}: visible text clears WCAG AAA contrast`,
        contrast.join("; "),
      );
      if (theme === "dark") {
        const cardBg = await page
          .locator('[data-surface="reply"]')
          .first()
          .evaluate((el) => getComputedStyle(el).backgroundColor);
        check(
          cardBg !== "rgb(255, 255, 255)",
          `${where}: card surface follows the dark theme`,
          cardBg,
        );
      }
      await page.screenshot({ path: join(OUT, `results-${theme}-390.png`) });
      check(errors.length === 0, `${where}: no page errors`, errors.join("; "));
      await context.close();
    }

    // Entry contrast and target floor in both themes, both widths.
    for (const theme of ["light", "dark"]) {
      const { context, page } = await launchPage(browser, { width: 390, height: 844, theme });
      await page.goto(`${BASE}/app`, { waitUntil: "domcontentloaded" });
      await page
        .getByRole("heading", { name: /Compare costs and see the catch/i })
        .waitFor({ timeout: 20000 });
      await settle(page, 600);
      const where = `entry-${theme} @ 390`;
      const targets = await smallTapTargets(page);
      check(
        targets.length === 0,
        `${where}: interactive targets at least 44px`,
        targets.join("; "),
      );
      const contrast = await contrastFailures(page);
      check(
        contrast.length === 0,
        `${where}: visible text clears WCAG AAA contrast`,
        contrast.join("; "),
      );
      const small = await smallTextFailures(page);
      check(small.length === 0, `${where}: no text under 13px`, small.join("; "));
      await context.close();
    }
  });

  /* ------------------------------------------------------------------ */
  /* 9. Motion, forced colours, performance and bandwidth guards         */
  /* ------------------------------------------------------------------ */

  await runSection("Motion and accessibility preferences", async () => {
    {
      const { context, page, errors } = await launchPage(browser, {
        width: 390,
        height: 844,
        reducedMotion: "reduce",
      });
      await openSeeded(page, freshTranscript(MEDICAL));
      await page.locator('[data-surface="reply"]').first().waitFor({ timeout: 25000 });
      await settle(page, 500);
      const motion = await page.evaluate(() => {
        const running = document
          .getAnimations()
          .filter((animation) => animation.playState === "running")
          .map((animation) => {
            const timing = animation.effect?.getComputedTiming?.();
            return {
              duration: Number(timing?.duration ?? 0),
              target: animation.effect?.target?.tagName ?? "?",
            };
          })
          .filter((entry) => Number.isFinite(entry.duration) && entry.duration > 200);
        const shift = document.documentElement.scrollWidth - document.documentElement.clientWidth;
        const sample = document.querySelector("[data-surface=reply]");
        const transition = sample ? getComputedStyle(sample).transitionProperty : "";
        return { running, shift, transition };
      });
      check(
        motion.running.length === 0,
        "reduced motion: no running animation over 200ms",
        JSON.stringify(motion.running.slice(0, 3)),
      );
      check(
        !/transform/.test(motion.transition),
        "reduced motion: transforms are not transitioned",
        motion.transition,
      );
      check(motion.shift <= 1, "reduced motion: layout still fits the phone", `${motion.shift}px`);
      check(errors.length === 0, "reduced motion: no page errors", errors.join("; "));
      await context.close();
    }

    {
      const { context, page, errors } = await launchPage(browser, { width: 390, height: 844 });
      await page.emulateMedia({ forcedColors: "active" });
      await openSeeded(page, freshTranscript(MEDICAL));
      await page.locator('[data-surface="reply"]').first().waitFor({ timeout: 25000 });
      await settle(page, 400);
      check((await overflowPx(page)) <= 1, "forced colours: no horizontal overflow");
      check(
        (await page.locator('[data-surface="reply"]').count()) >= 1,
        "forced colours: cards remain readable",
      );
      check(errors.length === 0, "forced colours: no page errors", errors.join("; "));
      await context.close();
    }

    {
      const { context, page, requests, errors } = await launchPage(browser, {
        width: 390,
        height: 844,
      });
      await page.goto(`${BASE}/app`, { waitUntil: "load" });
      await page
        .getByRole("heading", { name: /Compare costs and see the catch/i })
        .waitFor({ timeout: 20000 });
      await settle(page, 500);
      const resources = await page.evaluate(() =>
        performance.getEntriesByType("resource").map((entry) => ({
          name: entry.name,
          transfer: entry.transferSize ?? 0,
        })),
      );
      const forbidden = resources.filter((entry) => /ocr|tesseract|traineddata/i.test(entry.name));
      check(
        forbidden.length === 0,
        "bandwidth: no OCR assets on a normal visit",
        forbidden.map((f) => f.name).join("; "),
      );
      check(requests.length === 0, "bandwidth: no model call on entry", `${requests.length} calls`);
      const bytes = resources.reduce((sum, entry) => sum + entry.transfer, 0);
      note(
        "bandwidth",
        `entry resources ${resources.length}, mixed transfer ${Math.round(bytes / 1024)}KB`,
      );
      check(
        resources.length < 120,
        "bandwidth: entry resource count is bounded",
        `${resources.length}`,
      );
      check(errors.length === 0, "bandwidth: no page errors", errors.join("; "));
      await context.close();
    }
  });

  /* ------------------------------------------------------------------ */
  /* Summary                                                             */
  /* ------------------------------------------------------------------ */

  for (const line of info) console.log(line);
  console.log(
    `\nUI EVALS: ${passed}/${passed + failed} checks passed (${Math.round((passed / (passed + failed)) * 100)}%)`,
  );
  if (failures.length) {
    console.log("Failures:");
    for (const failure of failures) console.log(`  - ${failure}`);
  }
  console.log(`Evidence screenshots: ${OUT}`);
} finally {
  await browser.close();
}

process.exit(failed === 0 ? 0 : 1);
