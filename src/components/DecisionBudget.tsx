"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { readRand } from "@/lib/entry-values";
import { formatZar, toCents, toZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import { signal } from "@/lib/quality";
import { liveDraftKey, usePersistLiveDraft, useScenarioDraft } from "./live/useLiveDraft";
import { BudgetMarkerBar } from "@/components/BudgetMarkerBar";

/** A display-only check. Changing the budget never changes the priced rows or sends a message. */
export function DecisionBudget({
  monthlyZar,
  initial,
  partial = false,
  turnId,
}: {
  monthlyZar: number;
  initial?: number;
  partial?: boolean;
  turnId?: string;
}) {
  const key = liveDraftKey(turnId, "decision-budget");
  const saved = useScenarioDraft(key);
  const [budget, setBudget] = useState(() =>
    typeof saved?.budget === "number" ? (readRand(String(saved.budget)) ?? initial) : initial,
  );
  const [draft, setDraft] = useState(budget === undefined ? "" : String(budget));
  const [invalid, setInvalid] = useState(false);
  usePersistLiveDraft(key, { budget });
  const gap = budget === undefined ? null : toZar(toCents(budget) - toCents(monthlyZar));
  return (
    <div className="space-y-3 border-t border-line pt-3 text-body">
      <form
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          const value = readRand(draft);
          setInvalid(value === null);
          if (value !== null) {
            setBudget(value);
            signal("decision-budget-checked");
          }
        }}
      >
        <label className="block max-w-72 font-semibold">
          Monthly budget in rand
          <Input
            type="text"
            inputMode="decimal"
            value={draft}
            aria-invalid={invalid}
            onChange={(event) => {
              setDraft(event.target.value);
              setInvalid(false);
            }}
          />
        </label>
        {invalid && (
          <p className="text-catch" role="alert">
            Enter a budget in rand, for example 5 000.
          </p>
        )}
        <div className="flex flex-wrap gap-x-4">
          <Button type="submit" variant="secondary" size="sm" className="font-semibold">
            Check budget
          </Button>
          {(budget !== initial || draft !== (initial === undefined ? "" : String(initial))) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="px-0 text-accent underline"
              onClick={() => {
                setBudget(initial);
                setDraft(initial === undefined ? "" : String(initial));
                setInvalid(false);
              }}
            >
              Reset budget
            </Button>
          )}
        </div>
      </form>
      {budget !== undefined && (
        <BudgetMarkerBar monthlyZar={monthlyZar} budgetZar={budget} showDelta={false} />
      )}
      <p
        role="status"
        className={gap !== null && gap < 0 ? "font-semibold text-catch" : "font-semibold text-ink"}
      >
        {gap !== null &&
          budget !== undefined &&
          keepMoneyTogether(
            `${partial ? "Priced items only: " : ""}${gap === 0 ? "Exactly at" : `${formatZar(Math.abs(gap))} ${gap < 0 ? "over" : "under"}`} your ${formatZar(budget)} monthly budget.`,
          )}
      </p>
    </div>
  );
}
