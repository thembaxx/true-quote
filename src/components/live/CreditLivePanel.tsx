"use client";

import { useId, useMemo, useState } from "react";
import { searchCredit } from "@/lib/engine/credit";
import { formatZar } from "@/lib/engine/money";
import { MetricCard } from "@/components/cards/MetricCard";
import { Slider } from "@/components/ui/Slider";
import { clamp } from "@/lib/numbers";
import type { Profile } from "@/lib/profile";
import { LiveOptionRow } from "./LiveOptionRow";
import { LockQuoteButton } from "./LockQuoteButton";

export interface CreditLiveInput {
  principalZar: number;
  termMonths: number;
  monthlyBudgetZar?: number;
}

const PRINCIPAL_MIN = 1000;
const PRINCIPAL_MAX = 300000;
const TERM_MIN = 6;
const TERM_MAX = 72;
const BUDGET_MIN = 500;
const BUDGET_MAX = 20000;

function formatTerm(months: number): string {
  if (months % 12 === 0) return `${months / 12} years`;
  return `${months} months`;
}

/** Recomputes loan instalments and total cost as the amount, term and budget change. */
export function CreditLivePanel({
  initial,
  profile,
  turnId,
  verified = true,
}: {
  initial: CreditLiveInput;
  profile: Profile;
  turnId?: string | null;
  verified?: boolean;
}) {
  const [principal, setPrincipal] = useState(clamp(initial.principalZar, PRINCIPAL_MIN, PRINCIPAL_MAX));
  const [term, setTerm] = useState(clamp(initial.termMonths, TERM_MIN, TERM_MAX));
  const [budget, setBudget] = useState(
    clamp(initial.monthlyBudgetZar ?? 3000, BUDGET_MIN, BUDGET_MAX),
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectionId = useId();

  const { options } = useMemo(
    () =>
      searchCredit({
        principalZar: principal,
        termMonths: term,
        monthlyBudgetZar: budget,
      }),
    [principal, term, budget],
  );

  const selected = options.find((option) => option.offerId === selectedId) ?? options[0];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Slider
          label="Loan amount"
          value={principal}
          min={PRINCIPAL_MIN}
          max={PRINCIPAL_MAX}
          step={1000}
          onChange={setPrincipal}
          format={formatZar}
        />
        <Slider
          label="Term"
          value={term}
          min={TERM_MIN}
          max={TERM_MAX}
          step={6}
          onChange={setTerm}
          format={formatTerm}
        />
        <Slider
          label="Monthly budget"
          value={budget}
          min={BUDGET_MIN}
          max={BUDGET_MAX}
          step={100}
          onChange={setBudget}
          format={formatZar}
        />
      </div>

      {options.length === 0 ? (
        <p className="text-body text-ink-muted">
          No offer in this dataset covers that amount over that term. Try a smaller loan or a longer term.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {options.map((option) => (
            <LiveOptionRow
              key={option.offerId}
              title={`${option.lender} ${option.product}`}
              subtitle={option.withinBudget ? "Within budget" : "Over your budget"}
              amount={formatZar(option.monthlyTotalZar)}
              amountNote={`${option.annualRatePct}% a year`}
              selected={option.offerId === selected?.offerId}
              selectionId={selectionId}
              onSelect={() => setSelectedId(option.offerId)}
            />
          ))}
        </div>
      )}

      {selected && (
        <>
          <div className="grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
            <MetricCard
              variant="row"
              label="Interest and fees"
              value={formatZar(selected.totalCostZar)}
              hint={`${formatZar(selected.monthlyServiceFeeZar)} service fee and ${formatZar(selected.monthlyCreditLifeZar)} credit life a month.`}
              tone="amber"
            />
            <MetricCard
              variant="row"
              label="Total repayable"
              value={formatZar(selected.totalCostZar + principal)}
              hint={`${formatZar(selected.monthlyTotalZar)} a month over ${formatTerm(term)}, plus a ${formatZar(selected.initiationFeeZar)} initiation fee.`}
            />
          </div>
          {profile.selfEmployed && (
            <p className="text-body text-ink-muted">
              Self-employed income is assessed on bank statements and tax returns, and some lenders price that risk differently.
            </p>
          )}
          <div className="border-t border-line pt-4">
            <LockQuoteButton
              productId={selected.offerId}
              category="credit"
              provider={selected.lender}
              name={selected.product}
              monthlyZar={selected.monthlyTotalZar}
              inputs={{ principalZar: principal, termMonths: term, monthlyBudgetZar: budget }}
              turnId={turnId}
              disabled={!verified}
            />
          </div>
        </>
      )}
    </div>
  );
}
