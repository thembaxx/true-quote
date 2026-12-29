// Internal research only. No chat, customer records or application secrets.
import "./lib/alias-hooks.mjs";
import { collectRows } from "./rate-cards.mjs";
import { SITE_URL } from "../src/lib/site.ts";
import { homedir } from "node:os";
import { join } from "node:path";
import { mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { createHash } from "node:crypto";
import { parseArgs } from "node:util";

const {
  values: { live },
} = parseArgs({ options: { live: { type: "boolean" } } });
const dir = join(homedir(), ".treg", "quotedesk");
const topics = [
  "hospital plan vs comprehensive medical aid",
  "car insurance for first time drivers",
  "personal loan early settlement calculator",
  "car finance balloon payment calculator",
  "medical aid under R2000",
];
const rivals = ["hippo.co.za", "naked.insure", "pineapple.co.za"];
const rows = collectRows();
const sources = [...new Set(rows.filter((r) => r.sourceUrl).map((r) => r.sourceUrl.split("#")[0]))];
if (!live) {
  console.log("Preview only. Run pnpm research --live for free-only research.", {
    sources,
    topics,
    rivals,
    dir,
  });
  process.exit(0);
}
const read = (path, fallback) => {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (e) {
    if (e.code === "ENOENT") return fallback;
    throw e;
  }
};
const { token, active_org } = read(join(homedir(), ".treg", "config.json"), {});
if (!token || active_org !== "org8911") throw Error("Sign in to Treg team org8911 first");
const settings = read(join(dir, "settings.json"), {});
const statePath = join(dir, "baseline.json");
const state = read(statePath, {});
const date = new Date();
const stamp = date.toISOString().replaceAll(":", "-");
const report = [
  "# QuoteDesk weekly research",
  date.toISOString(),
  "External results are unverified. Review original documents before changing any figure.",
];
let failed = 0,
  calls = 0,
  stop = false;
async function call(tool, body, query = {}) {
  if (stop) throw Error("Treg calls paused");
  const url = new URL("https://treg.to/call/" + tool + ":free");
  url.search = new URLSearchParams(query);
  calls++;
  const response = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: { "X-Treg-Token": token, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(45000),
  });
  if (
    response.status === 401 ||
    response.status === 429 ||
    Number(response.headers.get("x-treg-cost-micro")) > 0
  )
    stop = true;
  if (stop || !response.ok) throw Error("Free request unavailable (HTTP " + response.status + ")");
  const data = await response.json();
  if (data.error) throw Error("Provider error");
  return data.output ?? data;
}
function clean(value) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 280)
    .replace(/[<>\[\]`]/g, "");
}
function link(value) {
  try {
    const url = new URL(value);
    if (url.hostname.endsWith("google.com") && url.pathname === "/goto") return "";
    if (["https:", "http:"].includes(url.protocol) && !url.username && !url.password)
      return url.href;
  } catch {}
  return "";
}
function compare(key, items) {
  const prev = state[key];
  state[key] = items;
  if (!prev) return "Baseline recorded";
  const added = items.filter((x) => !prev.includes(x));
  const removed = prev.filter((x) => !items.includes(x));
  return added.length || removed.length
    ? "Review changes. Added " +
        added.slice(0, 8).join(", ") +
        " | Removed " +
        removed.slice(0, 8).join(", ")
    : "Unchanged";
}
const jobs = [];
function job(title, fn) {
  jobs.push({ title, fn });
}
for (const source of sources) {
  const entries = rows.filter((r) => r.sourceUrl?.split("#")[0] === source);
  job(
    "Rate Watch · " +
      entries.map((r) => r.group + " / " + r.status + " / stale from " + r.staleFrom).join(", ") +
      "\n\n" +
      source,
    async () => {
      if (!source.startsWith("https://")) throw Error("Check source URL");
      if (new URL(source).pathname.toLowerCase().endsWith(".pdf")) {
        const res = await fetch(source, { signal: AbortSignal.timeout(30000), redirect: "error" });
        if (!res.ok) throw Error("Publisher HTTP " + res.status);
        const bytes = Buffer.from(await res.arrayBuffer());
        if (!bytes.subarray(0, 5).equals(Buffer.from("%PDF-"))) throw Error("Expected PDF");
        const hash = createHash("sha256").update(bytes).digest("hex");
        const previous = state[source];
        state[source] = hash;
        return !previous
          ? "PDF baseline recorded"
          : previous === hash
            ? "PDF unchanged"
            : "PDF changed. Review the original schedule.";
      }
      const page = (await call("treg.web.extract", { url: source })).pages?.[0];
      const text = page?.text ?? page?.markdown ?? page?.content;
      if (
        typeof text !== "string" ||
        text.length < 200 ||
        /captcha|access denied|just a moment/i.test(text.slice(0, 300))
      )
        throw Error("Check publisher manually");
      const figures = [
        ...new Set(text.match(/(?:R\s?\d[\d ,.]*\d|\d+(?:[.,]\d+)?\s?%)/g) ?? []),
      ].map((x) => x.trim());
      if (!figures.length) throw Error("No amounts extracted");
      return "Page amounts only. " + compare(source, figures);
    },
  );
}
function search(section, q, organic = false) {
  job(section + " · " + q, async () => {
    const results = async (tool) =>
      ((await call(tool, { q })).results ?? [])
        .map((row) => ({ ...row, url: link(row.url ?? row.link) }))
        .filter((row) => row.url && !/^[45]\d\d$/.test(clean(row.title)))
        .slice(0, 5);
    let hits = await results(organic ? "treg.google.serp.organic" : "treg.web.search");
    const fallback = organic && !hits.length;
    if (fallback) hits = await results("treg.web.search");
    if (!hits.length) throw Error("No usable search results");
    const urls = hits.map((h) => h.url);
    return [
      (fallback ? "Web search fallback. " : "") + compare(q, urls),
      ...hits.map(
        (h) => "- " + clean(h.title) + " <" + h.url + "> " + clean(h.snippet ?? h.description),
      ),
    ].join("\n");
  });
}
for (const topic of topics) {
  const q = topic + " South Africa";
  search("Growth Radar", q, true);
  job("Google AI Overview · " + q, async () => {
    const result = await call("litescrape.google.serp.ai_overview", undefined, {
      q,
      gl: "za",
      hl: "en",
    });
    const answer = result.ai_overview ?? result.data?.ai_overview ?? result.answer;
    if (!answer || JSON.stringify(answer).length < 50) throw Error("No usable overview");
    const found = JSON.stringify(answer).toLowerCase();
    return ["quotedesk", "clearcompare sa", new URL(SITE_URL).hostname].some((s) =>
      found.includes(s),
    )
      ? "Brand string found in overview response. Verify citation."
      : "No brand string in returned overview.";
  });
}
for (const domain of rivals) {
  search("Competitor Watch", "site:" + domain + " insurance new offers terms South Africa");
  search(
    "Campaign research",
    domain + " insurance advertising campaign South Africa " + date.getFullYear(),
  );
}
search("Product feedback", "site:reddit.com South Africa medical aid co-payment complaints");
search("Product feedback", "site:reddit.com South Africa car insurance excess complaints");
search(
  "Potential partners",
  "South Africa insurance brokers partnership programme comparison sites",
);

const day = (n) => new Date(date.getTime() - 86400000 * n).toISOString().slice(0, 10);
const period = { startDate: day(10), endDate: day(4) };
if (settings.searchConsoleSite) {
  job("Search Console " + period.startDate + " to " + period.endDate, async () => {
    const result = await call("google-search-console.performance", period, {
      siteUrl: settings.searchConsoleSite,
    });
    const row = result.rows?.[0];
    if (!row) throw Error("No performance data");
    return "Clicks " + Number(row.clicks) + " | Impressions " + Number(row.impressions);
  });
} else report.push("Search Console requires a connected site.");
if (/^\d+$/.test(settings.ga4PropertyId)) {
  job("GA4 " + period.startDate + " to " + period.endDate, async () => {
    const result = await call(
      "google-analytics.report",
      { dateRanges: [period], metrics: [{ name: "sessions" }, { name: "keyEvents" }] },
      { property_id: settings.ga4PropertyId },
    );
    const metrics = result.rows?.[0]?.metricValues;
    if (!metrics) throw Error("No analytics data");
    return "Sessions " + Number(metrics[0].value) + " | Key events " + Number(metrics[1].value);
  });
} else report.push("GA4 requires a connected property.");
async function worker() {
  while (jobs.length) {
    const job = jobs.shift();
    try {
      job.result = await job.fn();
    } catch (error) {
      failed++;
      job.result = "Unavailable. " + clean(error.message);
    }
  }
}
const ordered = [...jobs];
await Promise.all([worker(), worker()]);
for (const item of ordered) report.push("## " + item.title, item.result);
report.splice(
  2,
  0,
  failed + " unavailable of " + ordered.length + " checks. " + calls + " free-only Treg requests.",
);
mkdirSync(dir, { recursive: true });
const content = report.join("\n\n") + "\n";
writeFileSync(join(dir, stamp + ".md"), content);
for (const [path, data] of [
  [statePath, JSON.stringify(state, null, 2)],
  [join(dir, "latest.md"), content],
]) {
  const temp = path + "." + process.pid + ".tmp";
  writeFileSync(temp, data);
  renameSync(temp, path);
}
console.log(report[2], join(dir, "latest.md"));
if (failed === ordered.length) process.exitCode = 1;
