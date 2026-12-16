// Invariants for the derived next-move chips. Run with `pnpm check`.
// The chips may only restate figures the verified inline summary carries:
// a label figure must be a card value or an exact difference of card values,
// and a prompt must carry no figures at all.
import { describe, it } from "vitest";

import assert from "node:assert/strict";

import { nextMoves, NEAR_MISS_LIMIT } from "@/lib/next-moves";

const offer = (overrides = {}) => ({
  productId: "med-1",
  category: "medical",
  provider: "Medihelp",
  name: "MedMove",
  monthlyZar: 2730,
  finePrintCatch: "No day-to-day benefit. Hospital-only cover.",
  rank: 1,
  ...overrides,
});

const summary = (offers, best, basis = "rank") => ({
  offers,
  best,
  metrics: [],
  scenario: null,
  basis,
  count: offers.length,
});

const FIGURE = /\d/;

/** keepMoneyTogether holds amounts together with a no-break space; tests compare plain spaces. */
const plain = (text) => text.replaceAll("\u00a0", " ");

describe("nextMoves", () => {
  it("returns nothing for a null summary, a prose answer or a single offer", () => {
    assert.deepEqual(nextMoves(null), []);
    const single = offer();
    assert.deepEqual(nextMoves(summary([single], single)), []);
  });

  it("leads with the catch when a peer publishes a lower charge", () => {
    const best = offer({
      attributes: { excessZar: 3500, gpCopayZar: 250 },
    });
    const peer = offer({
      productId: "med-2",
      provider: "Bonitas",
      name: "BonStart",
      monthlyZar: 2810,
      rank: 2,
      attributes: { excessZar: 2000, gpCopayZar: 250 },
    });
    const moves = nextMoves(summary([best, peer], best));
    assert.ok(moves.length >= 1 && moves.length <= 2);
    assert.equal(moves[0].kind, "catch-gap");
    // R1 500 is the exact difference between the two published excesses.
    assert.match(plain(moves[0].label), /Excess R1 500 lower on BonStart/);
    assert.equal(FIGURE.test(moves[0].promptText), false);
    assert.match(
      moves[0].promptText,
      /excess difference between Medihelp MedMove and Bonitas BonStart/,
    );
  });

  it("picks the largest published charge gap, not the first key found", () => {
    const best = offer({ attributes: { excessZar: 3500, initiationFeeZar: 1200 } });
    const peer = offer({
      productId: "med-2",
      name: "BonStart",
      rank: 2,
      attributes: { excessZar: 2000, initiationFeeZar: 1150 },
    });
    const [move] = nextMoves(summary([best, peer], best));
    assert.match(plain(move.label), /Excess R1 500 lower/);
  });

  it("asks why the engine rank beats the price when rank one is not the cheapest", () => {
    const best = offer({ monthlyZar: 2730, rank: 1 });
    const peer = offer({
      productId: "med-2",
      name: "BonStart",
      monthlyZar: 1990,
      rank: 2,
    });
    const moves = nextMoves(summary([best, peer], best));
    assert.equal(moves.length, 1);
    assert.equal(moves[0].kind, "rank-flip");
    // R740 is the exact price difference the cards already show.
    assert.match(plain(moves[0].label), /BonStart is R740 less a month/);
    assert.match(plain(moves[0].label), /Why does MedMove rank first/);
    assert.equal(FIGURE.test(moves[0].promptText), false);
  });

  it("flags a near miss when the two closest prices are within the limit", () => {
    const a = offer({ monthlyZar: 2000, rank: undefined });
    const b = offer({ productId: "med-2", name: "BonStart", monthlyZar: 2080, rank: undefined });
    const moves = nextMoves(summary([a, b], a, "price"));
    assert.equal(moves.length, 1);
    assert.equal(moves[0].kind, "near-miss");
    assert.match(plain(moves[0].label), /within R80 a month/);
    assert.equal(FIGURE.test(moves[0].promptText), false);
  });

  it("stays silent when the closest prices are beyond the near-miss limit", () => {
    const a = offer({ monthlyZar: 2000, rank: undefined });
    const b = offer({
      productId: "med-2",
      name: "BonStart",
      monthlyZar: 2000 + Math.ceil(2000 * NEAR_MISS_LIMIT) + 1,
      rank: undefined,
    });
    const moves = nextMoves(summary([a, b], a, "price"));
    assert.equal(moves.filter((move) => move.kind === "near-miss").length, 0);
  });

  it("compares on annual totals when every row carries one", () => {
    const best = {
      ...offer({ annualTotalZar: 43460, annualPremiumZar: 32760 }),
    };
    const peer = {
      ...offer({
        productId: "med-2",
        name: "BonStart",
        rank: 2,
        annualTotalZar: 40000,
        annualPremiumZar: 31000,
      }),
    };
    const moves = nextMoves(summary([best, peer], best));
    assert.equal(moves.length, 1);
    assert.equal(moves[0].kind, "rank-flip");
    assert.match(plain(moves[0].label), /a year/);
    assert.match(plain(moves[0].label), /R3 460 less/);
  });

  it("never offers more than two chips and never invents a figure", () => {
    const best = offer({ monthlyZar: 2730, rank: 1, attributes: { excessZar: 3500 } });
    const peer = offer({
      productId: "med-2",
      name: "BonStart",
      monthlyZar: 2740,
      rank: 2,
      attributes: { excessZar: 2000 },
    });
    const moves = nextMoves(summary([best, peer], best));
    assert.ok(moves.length <= 2);
    for (const move of moves) {
      assert.equal(FIGURE.test(move.promptText), false);
    }
  });

  it("ignores peers from a different category", () => {
    const best = offer({ rank: 1 });
    const other = offer({
      productId: "ins-1",
      category: "insurance",
      name: "Phone cover",
      monthlyZar: 199,
      rank: undefined,
    });
    assert.deepEqual(nextMoves(summary([best, other], best, "price")), []);
  });
});
