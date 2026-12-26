// The shareable text summary must carry the same figures and terms as
// the PDF schedule, with the catch before the figure, and must never
// carry the decision id or intake inputs. Run with
// `pnpm check:share-text`. No model, no network, no build.
import { describe, it } from "vitest";

import assert from "node:assert/strict";

import { formatZar } from "@/lib/engine/money";
import { buildShareText, buildWhatsAppShareUrl } from "@/lib/quote-text";

/** Frame borders off, line wraps rejoined: for phrase assertions. */
function plain(text) {
  return text
    .split("\n")
    .map((line) => line.replace(/^\| /, "").replace(/ \|$/, ""))
    .join(" ")
    .replace(/\s+/g, " ");
}

const MEDICAL = {
  quote: {
    productId: "medihelp-medmove",
    category: "medical",
    provider: "Medihelp",
    name: "MedMove",
    monthlyZar: 2730,
    decisionId: "0b07c648e6c04dec9152879edacb1d55",
    finePrintCatch:
      "No day-to-day benefit: GP and specialist visits are paid in full by you, day-clinic cover pays 70% of the scheme rate.",
    inputs: { children: 2, monthlyIncome: 98765, dateOfBirth: "1980-01-01" },
    riskLabel: "Expected out-of-pocket, year",
    riskZar: 10700,
  },
};

const CREDIT = {
  quote: {
    productId: "nedbank-personal-loan",
    category: "credit",
    provider: "Nedbank",
    name: "Personal Loan",
    monthlyZar: 1925.49,
    decisionId: "d72fab5e2bc04315b5c301a7ff111db6",
    finePrintCatch: "Credit life insurance is added to the monthly repayment and is optional.",
    inputs: { principalZar: 50000, termMonths: 36 },
    riskLabel: "Cost of credit, over the term",
    riskZar: 20525.14,
  },
};

const CASES = [
  [
    "individual charges stay visible without being counted as complete costs",
    () => {
      const fee = buildShareText({
        quote: { ...CREDIT.quote, riskLabel: "Once-off initiation fee" },
      });
      assert.match(plain(fee), /Once-off initiation fee/);
      assert.doesNotMatch(plain(fee), /Total repayable/);
      const penalty = buildShareText({
        quote: { ...MEDICAL.quote, riskLabel: "Monthly late-joiner penalty" },
      });
      assert.match(plain(penalty), /Monthly late-joiner penalty/);
      assert.doesNotMatch(plain(penalty), /Annual cost of care/);
    },
  ],
  [
    "the catch leads, before the monthly figure",
    () => {
      const text = buildShareText(MEDICAL);
      const catchAt = text.indexOf("No day-to-day benefit");
      const monthlyAt = text.indexOf(formatZar(2730));
      assert.ok(catchAt > -1, "catch line present");
      assert.ok(monthlyAt > -1, "monthly figure present");
      assert.ok(catchAt < monthlyAt, "catch precedes the flattering number");
      assert.match(text, /Medihelp MedMove/);
      assert.ok(text.indexOf("Medihelp MedMove") > catchAt);
    },
  ],
  [
    "the medical summary carries premium, risk and annual cost of care",
    () => {
      const text = buildShareText(MEDICAL);
      assert.match(text, new RegExp(formatZar(2730).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
      assert.ok(text.includes(formatZar(32760)), "annual premium");
      assert.ok(text.includes(formatZar(10700)), "expected out-of-pocket");
      assert.ok(text.includes(formatZar(43460)), "annual cost of care");
      assert.match(text, /medihelp-medmove/);
      assert.match(text, /medical scheme rate table/);
      assert.match(plain(text), /not a live quote/);
      assert.match(plain(text), /scheme's rules/);
    },
  ],
  [
    "the credit summary carries cost of credit and total repayable",
    () => {
      const text = buildShareText(CREDIT);
      assert.ok(text.includes(formatZar(20525.14)), "cost of credit");
      assert.ok(text.includes(formatZar(70525.14)), "total repayable");
      assert.match(plain(text), /not a credit agreement/);
      assert.match(plain(text), /NCA affordability/);
      assert.doesNotMatch(text, /Annual cost of care/);
    },
  ],
  [
    "no decision id and no intake inputs travel in the shared text",
    () => {
      const text = buildShareText(MEDICAL);
      assert.doesNotMatch(text, /0b07c648e6c04dec9152879edacb1d55/);
      assert.ok(!text.includes(formatZar(98765)), "income figure absent");
      assert.doesNotMatch(text, /1980/);
      assert.doesNotMatch(text, /dateOfBirth|monthlyIncome/);
    },
  ],
  [
    "a bound summary names the reference and date, still without the decision id",
    () => {
      const text = buildShareText({
        quote: MEDICAL.quote,
        bound: { reference: "CC-TEST-1", at: "2026-12-08T10:00:00.000Z" },
      });
      assert.match(text, /Shortlist reference: CC-TEST-1/);
      assert.match(plain(text), /Shortlisted under reference CC-TEST-1/);
      assert.doesNotMatch(text, /0b07c648e6c04dec9152879edacb1d55/);
    },
  ],
  [
    "a missing catch is looked up from the source row, like the schedule",
    () => {
      const { finePrintCatch: _omitted, ...quote } = MEDICAL.quote;
      const text = buildShareText({ quote });
      assert.match(plain(text), /Day procedures outside the day-procedure network/);
    },
  ],
  [
    "every line of the frame aligns, whatever the copy says",
    () => {
      for (const data of [MEDICAL, CREDIT]) {
        const lines = buildShareText(data).split("\n");
        const widths = new Set(lines.map((line) => line.length));
        assert.equal(widths.size, 1, `one width, got ${[...widths].join(",")}`);
        assert.match(lines[0], /^\+-+ \[ QUOTE SUMMARY \] -+\+$/);
        assert.match(lines.at(-1), /^\+-+\+$/);
      }
    },
  ],
  [
    "the WhatsApp URL carries the share text verbatim plus the landing slug",
    () => {
      const url = buildWhatsAppShareUrl(MEDICAL, "https://example.test");
      assert.ok(url.startsWith("https://wa.me/?text="), "wa.me prefix");
      const decoded = decodeURIComponent(url.slice("https://wa.me/?text=".length));
      assert.ok(
        decoded.startsWith(`${buildShareText(MEDICAL)}\n\nCompare yours: `),
        "share text verbatim before the landing line",
      );
      assert.ok(decoded.endsWith("Compare yours: https://example.test/app?plan=medihelp-medmove"));
      assert.ok(
        decoded.indexOf("No day-to-day benefit") < decoded.indexOf(formatZar(2730)),
        "catch still precedes the figure",
      );
    },
  ],
  [
    "the WhatsApp URL encodes newlines, ampersands and hashes, and drops the decision id",
    () => {
      const tricky = {
        quote: {
          ...MEDICAL.quote,
          productId: "odd&slug#one",
          name: "Med & Move #1",
        },
      };
      const url = buildWhatsAppShareUrl(tricky, "https://example.test/");
      const encoded = url.slice("https://wa.me/?text=".length);
      assert.ok(!encoded.includes("\n"), "no raw newline");
      assert.ok(!encoded.includes("&"), "no raw ampersand");
      assert.ok(!encoded.includes("#"), "no raw hash");
      assert.ok(!encoded.includes(" "), "no raw space");
      const decoded = decodeURIComponent(encoded);
      assert.ok(decoded.startsWith(buildShareText(tricky)), "round-trips to the share text");
      assert.ok(decoded.includes("?plan=odd&slug#one"), "slug lands after decoding");
      assert.doesNotMatch(decoded, /0b07c648e6c04dec9152879edacb1d55/);
      assert.doesNotMatch(url, /0b07c648e6c04dec9152879edacb1d55/);
    },
  ],
];

describe("shareable quote text", () => {
  for (const [name, fn] of CASES) {
    it(name, fn);
  }
});
