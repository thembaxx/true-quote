// The widget stack a card earns is decided by the fields its row carries.
// Run with `pnpm test`. No model, no network, no build.
import { describe, it } from "vitest";

import assert from "node:assert/strict";

import { cardWidgetKinds } from "@/lib/card-widgets";
import { searchCreditCards, searchCreditCard } from "@/lib/engine/credit-card";
import { searchCredit } from "@/lib/engine/credit";
import { searchHomeLoan } from "@/lib/engine/home-loan";
import { searchInsurance } from "@/lib/engine/insurance";
import { searchMedical } from "@/lib/engine/medical";

const CASES = [
  [
    "each current engine row resolves to exactly its category widget",
    () => {
      const medical = searchMedical({ children: 1 }).options[0];
      assert.deepEqual(cardWidgetKinds(medical), ["cover-bars"]);

      const insurance = searchInsurance({
        product: "car",
        sumInsuredZar: 300000,
        ageYears: 40,
      }).quotes[0];
      assert.deepEqual(cardWidgetKinds(insurance), ["excess"]);

      const loan = searchCredit({ principalZar: 50000, termMonths: 36 }).options[0];
      assert.deepEqual(cardWidgetKinds(loan), ["impact", "instalment-breakdown"]);
      // The wired impact is the sourced once-off fee, labelled as itself.
      assert.equal(loan.impactZar, loan.initiationFeeZar);
      assert.equal(loan.impactLabel, "Initiation fee once-off");

      const limit = searchCreditCards({ desiredLimitZar: 5000 }).options[0];
      assert.equal(limit.minLimitZar, undefined);
      assert.deepEqual(cardWidgetKinds(limit), []);

      const payoff = searchCreditCard({
        balanceZar: 40000,
        monthlyPaymentZar: 2500,
      }).options[0];
      assert.deepEqual(cardWidgetKinds(payoff), ["cost-to-settle"]);

      const home = searchHomeLoan({ principalZar: 2000000, termMonths: 240 }).options[0];
      // The builder renames offerId to the card's productId before the shell
      // resolves widgets, so the resolver test feeds card-shaped props.
      assert.deepEqual(cardWidgetKinds({ ...home, productId: home.offerId }), ["total-cost"]);
    },
  ],
  [
    "a row earns every widget its data supports, in a stable order",
    () => {
      const kinds = cardWidgetKinds({
        productId: "example-credit-card",
        minLimitZar: 1000,
        maxLimitZar: 80000,
        excessZar: 5000,
        gpCoverPct: 80,
        totalCostZar: 1200,
        monthsToSettle: 6,
      });
      assert.deepEqual(kinds, ["limit-range", "cover-bars", "excess", "cost-to-settle"]);
    },
  ],
  [
    "absent or partial data earns no widget, never a guessed one",
    () => {
      assert.deepEqual(cardWidgetKinds({}), []);
      assert.deepEqual(cardWidgetKinds({ minLimitZar: 1000 }), []);
      assert.deepEqual(cardWidgetKinds({ minLimitZar: 5000, maxLimitZar: 5000 }), []);
      // One breakdown segment is a figure, not a breakdown.
      assert.deepEqual(cardWidgetKinds({ monthlyInstalmentZar: 2500 }), []);
      // A total cost alone says nothing about settling or a bond.
      assert.deepEqual(cardWidgetKinds({ totalCostZar: 5000 }), []);
      assert.deepEqual(cardWidgetKinds({ productId: "fnb-personal-loan", totalCostZar: 5000 }), []);
    },
  ],
  [
    "a quantified impact leads the stack, and only when the row carries one",
    () => {
      assert.deepEqual(cardWidgetKinds({ impactZar: 360 }), ["impact"]);
      assert.deepEqual(
        cardWidgetKinds({
          productId: "example-credit-card",
          impactZar: 1200,
          monthsToSettle: 6,
          totalCostZar: 5000,
        }),
        ["impact", "cost-to-settle"],
      );
      assert.deepEqual(cardWidgetKinds({ productId: "example" }), []);
    },
  ],
];

describe("card widgets", () => {
  for (const [name, run] of CASES) {
    it(name, run);
  }
});
