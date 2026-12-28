// The refresh list: every rate row grouped by publisher, marked stale, due
// soon (inside RATE_CARD_DUE_SOON_DAYS) or current, with the day it lapses.
// Read-only: it prints, it never writes data files. Exit 1 when anything is
// stale, else 0; `--now=YYYY-MM-DD` previews a future date, `--json` prints
// the rows as data. Deliberately not part of `pnpm check`: the freshness
// check is what fails, this script is how a person finds out why and what
// to refresh next (see "Refreshing the rate tables" in README.md).

import "./lib/alias-hooks.mjs";
import { fileURLToPath, pathToFileURL } from "node:url";

const { MEDICAL_PLANS } = await import("../src/lib/data/medical-schemes.ts");
const { INSURANCE_PLANS } = await import("../src/lib/data/insurance-plans.ts");
const { CREDIT_OFFERS } = await import("../src/lib/data/credit-offers.ts");
const { CREDIT_CARD_OFFERS } = await import("../src/lib/data/credit-cards.ts");
const { HOME_LOAN_OFFERS } = await import("../src/lib/data/home-loans.ts");
const { RATE_CARD_DUE_SOON_DAYS, isPublishedRateCard, rateCardFreshness } =
  await import("../src/lib/data/rate-card.ts");

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function entry(group, label, meta, detail, now) {
  const fresh = rateCardFreshness(meta, now);
  return {
    group,
    label,
    kind: isPublishedRateCard(meta) ? "published" : "indicative",
    effectiveFrom: meta.effectiveFrom,
    rateCardVersion: meta.rateCardVersion,
    sourceUrl: meta.sourceUrl,
    detail,
    status: fresh.status,
    staleFrom: fresh.staleFrom ? fresh.staleFrom.toISOString().slice(0, 10) : null,
    daysUntilStale: fresh.daysUntilStale,
  };
}

/** Indicative rows sharing one vintage lapse together, so they list as one dataset. */
function collapse(rows, group, labelOf, now) {
  const byVintage = new Map();
  for (const row of rows) {
    const key = `${row.effectiveFrom}|${row.rateCardVersion}`;
    const members = byVintage.get(key) ?? [];
    members.push(row);
    byVintage.set(key, members);
  }
  return [...byVintage.values()].map((members) =>
    entry(
      group,
      labelOf(members),
      members[0],
      `${members.length} rows: ${members.map((row) => row.id).join(", ")}`,
      now,
    ),
  );
}

/** Every dataset the engines price from, classified against `now`. */
export function collectRows(now = new Date()) {
  const medical = MEDICAL_PLANS.map((plan) =>
    entry(plan.scheme, `${plan.scheme} ${plan.plan}`, plan, plan.rateCardVersion, now),
  );
  const insurance = collapse(
    INSURANCE_PLANS,
    "Insurance (published schedules)",
    (members) =>
      `${members.length} plans across ${new Set(members.map((m) => m.provider)).size} insurers`,
    now,
  );
  const credit = collapse(
    CREDIT_OFFERS,
    "Personal credit (published scenarios)",
    (members) =>
      `${members.length} offers across ${new Set(members.map((m) => m.lender)).size} lenders`,
    now,
  );
  const cards = collapse(
    CREDIT_CARD_OFFERS,
    "Credit cards (published fees)",
    (members) =>
      `${members.length} offers across ${new Set(members.map((m) => m.issuer)).size} issuers`,
    now,
  );
  const homeLoans = collapse(
    HOME_LOAN_OFFERS,
    "Home loans (published fees and SARB prime)",
    (members) =>
      `${members.length} offers across ${new Set(members.map((m) => m.lender)).size} lenders`,
    now,
  );
  return [...medical, ...insurance, ...credit, ...cards, ...homeLoans].sort((a, b) => {
    const days = (row) => row.daysUntilStale ?? Number.NEGATIVE_INFINITY;
    return days(a) - days(b);
  });
}

function line(row) {
  const when =
    row.daysUntilStale === null
      ? "effectiveFrom cannot be read"
      : row.status === "stale" && row.daysUntilStale > 0
        ? `not yet effective (from ${row.effectiveFrom}), stale from ${row.staleFrom}`
        : row.status === "stale"
          ? `stale since ${row.staleFrom}`
          : `stale from ${row.staleFrom} (in ${row.daysUntilStale} days)`;
  const source = row.sourceUrl ? ` — ${row.sourceUrl}` : " — no publisher document (indicative)";
  return `  - ${row.label} [${row.group}] effective ${row.effectiveFrom} — ${when}${source}`;
}

/** The human report: stale first, then due soon, then current. */
export function formatReport(rows, now = new Date()) {
  const at = now.toISOString().slice(0, 10);
  const sections = [
    [
      "STALE — refresh or retire before pricing another year",
      rows.filter((r) => r.status === "stale"),
    ],
    [
      `DUE SOON — lapses within ${RATE_CARD_DUE_SOON_DAYS} days`,
      rows.filter((r) => r.status === "due-soon"),
    ],
    ["CURRENT", rows.filter((r) => r.status === "current")],
  ];
  const out = [`Rate cards at ${at} (due-soon horizon ${RATE_CARD_DUE_SOON_DAYS} days)`];
  for (const [title, members] of sections) {
    out.push("", `${title} (${members.length})`);
    out.push(...(members.length ? members.map(line) : ["  (none)"]));
  }
  const stale = sections[0][1].length;
  out.push(
    "",
    `Summary: ${stale} stale, ${sections[1][1].length} due soon, ${sections[2][1].length} current, ${rows.length} listed.`,
    stale > 0 ? "Exit 1: refresh the stale rows above, then re-run." : "Exit 0: nothing stale.",
  );
  return out.join("\n");
}

function parseArgs(argv) {
  let now = new Date();
  let json = false;
  for (const arg of argv) {
    if (arg === "--json") json = true;
    else if (arg.startsWith("--now=")) {
      const value = arg.slice("--now=".length);
      const parsed = DAY.test(value) ? new Date(`${value}T00:00:00Z`) : null;
      if (!parsed || Number.isNaN(parsed.getTime())) {
        throw new Error(`--now needs a yyyy-mm-dd date, got "${value}"`);
      }
      now = parsed;
    } else {
      throw new Error(`unknown argument "${arg}" (use --now=yyyy-mm-dd and/or --json)`);
    }
  }
  return { now, json };
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === pathToFileURL(fileURLToPath(import.meta.url)).href
) {
  let parsed;
  try {
    parsed = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`rate-cards: ${error.message}`);
    process.exit(2);
  }
  const rows = collectRows(parsed.now);
  if (parsed.json) {
    console.log(
      JSON.stringify(
        { now: parsed.now.toISOString().slice(0, 10), dueSoonDays: RATE_CARD_DUE_SOON_DAYS, rows },
        null,
        2,
      ),
    );
  } else {
    console.log(formatReport(rows, parsed.now));
  }
  process.exit(rows.some((row) => row.status === "stale") ? 1 : 0);
}
