// Route-level performance trace for the two public entry routes.
// Loads `/` and `/renewal` in a fresh mobile-sized Chromium context against a
// production build, records TTFB, load, LCP, CLS and transfer bytes per asset
// kind, then checks them against scripts/route-perf-budgets.json.
//
// Run against a production server (`pnpm build && pnpm start`) so the numbers
// reflect shipped chunks and fonts, not the dev server:
//   pnpm perf:route
// Point at another host with ROUTE_PERF_BASE_URL. Deliberately not part of
// `pnpm check`, which stays browser-free and offline.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const BASE = (process.env.ROUTE_PERF_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const BUDGETS = JSON.parse(readFileSync("scripts/route-perf-budgets.json", "utf8"));
const OUT = join("test-results", "route-perf");

const kb = (bytes) => Math.round((bytes / 1024) * 10) / 10;

async function traceRoute(browser, path) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error).slice(0, 160)));
  await page.addInitScript(() => {
    window.__routePerf = { lcp: 0, cls: 0 };
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.startTime > window.__routePerf.lcp) window.__routePerf.lcp = entry.startTime;
        }
      }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) window.__routePerf.cls += entry.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    } catch {
      // Observers are best-effort evidence; navigation timings still record.
    }
  });

  const response = await page.goto(`${BASE}${path}`, {
    waitUntil: "load",
    timeout: 30_000,
  });
  await page.waitForTimeout(750);
  const metrics = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const resources = performance
      .getEntriesByType("resource")
      .filter((entry) => entry.name.startsWith(location.origin));
    const bucket = (match) =>
      resources
        .filter((entry) => match(new URL(entry.name).pathname))
        .reduce((sum, entry) => sum + (entry.transferSize || 0), 0);
    return {
      ttfbMs: Math.round(nav ? nav.responseStart - nav.requestStart : 0),
      domContentLoadedMs: Math.round(nav?.domContentLoadedEventEnd ?? 0),
      loadMs: Math.round(nav?.loadEventEnd ?? 0),
      lcpMs: Math.round(window.__routePerf?.lcp ?? 0),
      cls: Math.round((window.__routePerf?.cls ?? 0) * 1000) / 1000,
      jsBytes: bucket((pathname) => pathname.endsWith(".js")),
      cssBytes: bucket((pathname) => pathname.endsWith(".css")),
      fontBytes: bucket((pathname) => /\.(woff2?|ttf|otf)$/.test(pathname)),
      otherBytes: resources
        .filter((entry) => {
          const pathname = new URL(entry.name).pathname;
          return !/\.(js|css|woff2?|ttf|otf)$/.test(pathname);
        })
        .reduce((sum, entry) => sum + (entry.transferSize || 0), 0),
      requests: resources.length,
    };
  });
  const result = {
    path,
    status: response?.status() ?? 0,
    ...metrics,
    transferKb: kb(metrics.jsBytes + metrics.cssBytes + metrics.fontBytes + metrics.otherBytes),
    jsKb: kb(metrics.jsBytes),
    cssKb: kb(metrics.cssBytes),
    fontKb: kb(metrics.fontBytes),
    otherKb: kb(metrics.otherBytes),
    pageErrors: errors,
  };
  await context.close();
  return result;
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const rows = [];
for (const path of Object.keys(BUDGETS.routes)) {
  rows.push(await traceRoute(browser, path));
}
await browser.close();

const problems = [];
for (const row of rows) {
  const budget = BUDGETS.routes[row.path];
  if (row.status !== 200) problems.push(`${row.path} answered ${row.status}`);
  if (row.pageErrors.length > 0)
    problems.push(`${row.path} page errors: ${row.pageErrors.join("; ")}`);
  if (row.transferKb > budget.transferKb) {
    problems.push(`${row.path} transfer ${row.transferKb}KB exceeds ${budget.transferKb}KB`);
  }
  if (row.lcpMs > budget.lcpMs) {
    problems.push(`${row.path} LCP ${row.lcpMs}ms exceeds ${budget.lcpMs}ms`);
  }
  if (row.cls > budget.cls) {
    problems.push(`${row.path} CLS ${row.cls} exceeds ${budget.cls}`);
  }
}

console.log("route performance trace");
for (const row of rows) {
  console.log(
    `  ${row.path}: ${row.transferKb}KB transfer (${row.jsKb} JS, ${row.cssKb} CSS, ${row.fontKb} font, ${row.otherKb} other), ${row.requests} requests, TTFB ${row.ttfbMs}ms, load ${row.loadMs}ms, LCP ${row.lcpMs}ms, CLS ${row.cls}`,
  );
}
for (const problem of problems) console.log(`  FAIL  ${problem}`);
writeFileSync(
  join(OUT, "summary.json"),
  JSON.stringify({ capturedAt: new Date().toISOString(), base: BASE, rows, problems }, null, 2),
);
console.log(`\n${rows.length} routes, ${problems.length} failing. Evidence in ${OUT}`);
process.exit(problems.length === 0 ? 0 : 1);
