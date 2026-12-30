// Full-page visual audit (plans/018, skill section 5 made repeatable).
// Screenshots desktop and 390x844 mobile for the entry, help and privacy
// routes plus a worst-case seeded results desk (hundred-character names,
// billion-rand figures, padded fine print), then asserts the failures a
// screenshot review would catch:
// horizontal overflow, a headline stuck below full opacity, sub-13px text
// in the opening viewport, and a header that wraps to more than one line.
// Run against a dev server: `pnpm visual:audit` (VISUAL_AUDIT_BASE_URL to
// override http://localhost:3000). Deliberately not part of `pnpm check`,
// which stays browser-free; this is a pre-release ritual.

import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const BASE = process.env.VISUAL_AUDIT_BASE_URL ?? "http://localhost:3000";
// `seed` replays the medical transcript so the desk renders a finished
// comparison (the results state), not the empty first run.
const TRANSCRIPT = JSON.parse(readFileSync("tests/fixtures/medical-transcript.json", "utf8"));
const INTAKE = JSON.parse(readFileSync("tests/fixtures/intake-transcript.json", "utf8"));
const ROUTES = [
  { path: "/data-usage", slug: "data-usage" },
  { path: "/renewal", slug: "renewal" },
  { path: "/app", slug: "intake", seed: "intake" },
  { path: "/app", slug: "home" },
  { path: "/app", slug: "results", seed: true },
  { path: "/app", slug: "results-worst", seed: "worst" },
  { path: "/help", slug: "help" },
  { path: "/privacy", slug: "privacy" },
  { path: "/accessibility", slug: "accessibility" },
];

const WORST_PROVIDER = "A Very Long Mutual Medical Scheme Administrator Holdings";
const WORST_PLAN = "Comprehensive Hospital Network Plus Saver Executive Royal Prestige";

/** The medical transcript with extreme-but-plausible display strings swapped in. */
function worstCaseTranscript() {
  let json = JSON.stringify(TRANSCRIPT);
  json = json
    .replaceAll("BonStart Plus", WORST_PLAN)
    .replaceAll("MedMove", WORST_PLAN)
    .replaceAll("Medihelp", WORST_PROVIDER)
    .replaceAll("Bonitas", WORST_PROVIDER);
  json = json.replaceAll(
    '"finePrintCatch":"',
    '"finePrintCatch":"Every GP, specialist, medicine and scan cost is paid by you in full, and non-network admission attracts the full penalty co-payment, ',
  );
  // Scale money fields uniformly so the desk's own arithmetic re-check
  // (annualPremium = 12 x monthly, annualTotal = premium + shortfall)
  // still holds on the seeded transcript.
  const scale = (key) => new RegExp(`"${key}":(\\d+(?:\\.\\d+)?)`, "g");
  for (const key of [
    "monthlyPremiumZar",
    "annualPremiumZar",
    "annualTotalZar",
    "annualShortfallZar",
    "monthlyZar",
  ]) {
    json = json.replace(
      scale(key),
      (_m, v) => `"${key}":${Math.round(Number(v) * 1_000_000 * 100) / 100}`,
    );
  }
  const parsed = JSON.parse(json);
  // A distinct chat id: the results route seeds the same context first, and
  // the init guard keys on the chat id, so the worst-case seed must not
  // collide with the transcript it replaces.
  parsed.chatId = `${TRANSCRIPT.chatId}-worst`;
  return parsed;
}
const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
  { name: "phone-small", width: 320, height: 568 },
];
const OUT = join(process.cwd(), "test-results", "visual-audit");

const failures = [];
const notes = [];

function check(condition, message) {
  if (condition) notes.push(`  pass  ${message}`);
  else failures.push(message);
}

const browser = await chromium.launch();
mkdirSync(OUT, { recursive: true });

for (const viewport of VIEWPORTS) {
  const context = await browser.newContext({ viewport });
  for (const route of ROUTES) {
    const page = await context.newPage();
    if (route.seed) {
      const seedData =
        route.seed === "worst"
          ? worstCaseTranscript()
          : route.seed === "intake"
            ? INTAKE
            : TRANSCRIPT;
      await page.addInitScript((seedJson) => {
        const seed = JSON.parse(seedJson);
        if (sessionStorage.getItem("truequote.chat") === seed.chatId) return;
        sessionStorage.setItem("truequote.chat", seed.chatId);
        sessionStorage.setItem(`truequote.messages.${seed.chatId}`, JSON.stringify(seed.messages));
      }, JSON.stringify(seedData));
    }
    const pageErrors = [];
    page.on("pageerror", (error) => pageErrors.push(String(error).slice(0, 160)));
    const url = `${BASE}${route.path}`;
    try {
      await page.goto(url, { waitUntil: "networkidle", timeout: 30000 });
    } catch {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
    }
    await page.waitForTimeout(1800);
    await page.screenshot({ path: join(OUT, `${route.slug}-${viewport.name}.png`) });

    const audit = await page.evaluate(() => {
      const de = document.documentElement;
      const h1 = document.querySelector("h1");
      const h1Opacities = h1
        ? [...h1.querySelectorAll("*")].map((el) => Number(getComputedStyle(el).opacity))
        : [];
      const smallText = [];
      for (const el of document.querySelectorAll("body *")) {
        const rect = el.getBoundingClientRect();
        if (rect.width <= 2 || rect.height <= 2) continue;
        if (rect.bottom <= 0 || rect.top >= window.innerHeight) continue;
        const style = getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden") continue;
        if (Number.parseFloat(style.fontSize) >= 13) continue;
        const text = [...el.childNodes]
          .filter((node) => node.nodeType === 3)
          .map((node) => node.textContent.trim())
          .join(" ")
          .trim();
        if (text)
          smallText.push(`${el.tagName.toLowerCase()} "${text.slice(0, 40)}" ${style.fontSize}`);
        if (smallText.length >= 8) break;
      }
      const wrappedControls = [];
      const controls = document.querySelectorAll(
        'button, [role="button"], [role="tab"], [role="radio"], summary',
      );
      for (const el of controls) {
        if (el.closest(".sr-only")) continue;
        if (
          el.checkVisibility &&
          !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
        )
          continue;
        const style = getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden") continue;
        if (el.tagName === "A" && style.display === "inline") continue;
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
          acceptNode(node) {
            if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
            const parent = node.parentElement;
            if (!parent || parent.closest('[aria-hidden="true"]')) return NodeFilter.FILTER_REJECT;
            const ps = getComputedStyle(parent);
            if (ps.display === "none" || ps.visibility === "hidden")
              return NodeFilter.FILTER_REJECT;
            return NodeFilter.FILTER_ACCEPT;
          },
        });
        let wrapped = "";
        while (walker.nextNode()) {
          const range = document.createRange();
          range.selectNodeContents(walker.currentNode);
          const tops = [];
          for (const rect of range.getClientRects()) {
            if (rect.width <= 1 || rect.height <= 1) continue;
            if (!tops.some((top) => Math.abs(top - rect.top) <= 2)) tops.push(rect.top);
          }
          if (tops.length > 1) {
            wrapped = walker.currentNode.nodeValue.trim().replace(/\s+/g, " ").slice(0, 48);
            break;
          }
        }
        if (wrapped) {
          wrappedControls.push(`${el.tagName.toLowerCase()} "${wrapped}"`);
          if (wrappedControls.length >= 6) break;
        }
      }
      const header = document.querySelector("header");
      return {
        overflow: de.scrollWidth - window.innerWidth,
        h1MinOpacity: h1Opacities.length ? Math.min(...h1Opacities) : null,
        smallText,
        wrappedControls,
        headerHeight: header ? header.getBoundingClientRect().height : null,
        worstMarker: document.body.innerText.includes("Very Long Mutual"),
      };
    });

    const where = `${route.path} @ ${viewport.name}`;
    check(audit.overflow <= 1, `${where}: no horizontal overflow (${audit.overflow}px)`);
    check(
      audit.h1MinOpacity === null || audit.h1MinOpacity >= 0.99,
      `${where}: headline settled at full opacity (${audit.h1MinOpacity ?? "no h1"})`,
    );
    check(
      audit.smallText.length === 0,
      `${where}: no sub-13px text above the fold${audit.smallText.length ? ` (${audit.smallText.join("; ")})` : ""}`,
    );
    check(
      audit.wrappedControls.length === 0,
      `${where}: button and tab labels stay on one line${audit.wrappedControls.length ? ` (${audit.wrappedControls.join("; ")})` : ""}`,
    );
    check(
      audit.headerHeight === null || audit.headerHeight <= 80,
      `${where}: single-line header (${audit.headerHeight === null ? "no site header on this route" : `${audit.headerHeight}px`})`,
    );
    check(
      pageErrors.length === 0,
      `${where}: no page errors${pageErrors.length ? ` (${pageErrors.join("; ")})` : ""}`,
    );
    if (route.slug === "results-worst") {
      check(
        audit.worstMarker,
        `${where}: worst-case provider name actually rendered (seed took effect)`,
      );
    }
    await page.close();
  }
  await context.close();
}

await browser.close();

console.log("visual audit");
for (const note of notes) console.log(note);
for (const failure of failures) console.log(`  FAIL  ${failure}`);
console.log(`\n${notes.length} passed, ${failures.length} failing. Screenshots in ${OUT}`);
process.exit(failures.length === 0 ? 0 : 1);
