"use client";

import { useId, useMemo, useState } from "react";
import { searchHomeLoan } from "@/lib/engine/home-loan";
import { formatZar } from "@/lib/engine/money";
import { Slider } from "@/components/ui/Slider";
import { clamp } from "@/lib/numbers";
import { CatchCard, DetailCard, SelectedDetailShell } from "./DetailCard";
import { LiveOptionRow } from "./LiveOptionRow";
import { LockQuoteButton } from "./LockQuoteButton";
import { RiskBalance } from "./RiskBalance";
import { WhatIfControls } from "./WhatIfControls";
import { BudgetControl, budgetSubtitle } from "./BudgetControl";
import {
  draftNullableNumber,
  draftNumber,
  draftString,
  liveDraftKey,
  useScenarioDraft,
  useDeferredSnapshot,
  usePersistLiveDraft,
} from "./useLiveDraft";

export interface HomeLoanLiveInput {
  principalZar: number;
  termMonths: number;
  monthlyBudgetZar?: number;
}

const PRINCIPAL_MIN = 100000;
const PRINCIPAL_MAX = 12000000;
const TERM_MIN = 60;
const TERM_MAX = 360;
const BUDGET_MIN = 500;
const BUDGET_MAX = 100000;
const SUGGESTED_BUDGET = 20000;

function formatTerm(months: number): string {
  if (months % 12 === 0) return `${months / 12} years`;
  return `${months} months`;
}

/** Recomputes home loan instalments and total cost as amount, term and budget change. */
export function HomeLoanLivePanel({
  initial,
  turnId,
  verified = true,
}: {
  initial: HomeLoanLiveInput;
  turnId?: string | null;
  verified?: boolean;
}) {
  const draftKey = liveDraftKey(turnId, "homeLoan");
  const draft = useScenarioDraft(draftKey);
  const [principal, setPrincipal] = useState(() =>
    draftNumber(
      draft,
      "principal",
      clamp(initial.principalZar, PRINCIPAL_MIN, PRINCIPAL_MAX),
      PRINCIPAL_MIN,
      PRINCIPAL_MAX,
    ),
  );
  const [term, setTerm] = useState(() =>
    draftNumber(draft, "term", clamp(initial.termMonths, TERM_MIN, TERM_MAX), TERM_MIN, TERM_MAX),
  );
  const [budget, setBudget] = useState<number | null>(() =>
    draftNullableNumber(
      draft,
      "budget",
      initial.monthlyBudgetZar === undefined
        ? null
        : clamp(initial.monthlyBudgetZar, BUDGET_MIN, BUDGET_MAX),
      BUDGET_MIN,
      BUDGET_MAX,
    ),
  );
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    draftString(draft, "selectedId", null),
  );
  const selectionId = useId();
  usePersistLiveDraft(draftKey, { principal, term, budget, selectedId });

  const reset = () => {
    setPrincipal(clamp(initial.principalZar, PRINCIPAL_MIN, PRINCIPAL_MAX));
    setTerm(clamp(initial.termMonths, TERM_MIN, TERM_MAX));
    setBudget(
      initial.monthlyBudgetZar === undefined
        ? null
        : clamp(initial.monthlyBudgetZar, BUDGET_MIN, BUDGET_MAX),
    );
    setSelectedId(null);
  };

  // Memoised snapshot priced via the shared deferred helper: sliders bind
  // immediate state, the search, risk balance and lock evidence read the
  // deferred copy.
  const searchInput = useMemo(
    () => ({
      principalZar: principal,
      termMonths: term,
      ...(budget === null ? {} : { monthlyBudgetZar: budget }),
    }),
    [principal, term, budget],
  );
  const { snapshot: deferredInput, pending } = useDeferredSnapshot(searchInput);
  const { options } = useMemo(() => searchHomeLoan(deferredInput), [deferredInput]);
  const changed =
    principal !== clamp(initial.principalZar, PRINCIPAL_MIN, PRINCIPAL_MAX) ||
    term !== clamp(initial.termMonths, TERM_MIN, TERM_MAX) ||
    budget !==
      (initial.monthlyBudgetZar === undefined
        ? null
        : clamp(initial.monthlyBudgetZar, BUDGET_MIN, BUDGET_MAX)) ||
    selectedId !== null;

  const selected = options.find((option) => option.offerId === selectedId) ?? options[0];

  return (
    <div className="flex flex-col gap-4" aria-busy={pending}>
      {pending && (
        <p role="status" className="sr-only">
          Updating figures
        </p>
      )}
      <WhatIfControls
        pending={pending}
        changed={changed}
        summary={
          selected ? (
            <>
              <span className="font-medium text-ink">
                {selected.lender} {selected.product}
              </span>
              <span className="text-ink-subtle">, </span>
              <span className="figure text-ink">{formatZar(selected.monthlyTotalZar)}</span>
              <span className="text-ink-subtle">/mo</span>
              <span className="text-ink-subtle">, </span>
              <span className="figure text-catch">{formatZar(selected.totalCostZar)}</span>
              <span className="text-ink-subtle"> cost of credit</span>
            </>
          ) : null
        }
        onReset={reset}
      >
        <Slider
          label="Loan amount"
          value={principal}
          min={PRINCIPAL_MIN}
          max={PRINCIPAL_MAX}
          step={10000}
          onChange={setPrincipal}
          format={formatZar}
          numeric
        />
        <Slider
          label="Term"
          value={term}
          min={TERM_MIN}
          max={TERM_MAX}
          step={12}
          onChange={setTerm}
          format={formatTerm}
          numeric={{ suffix: "months" }}
        />
        <BudgetControl
          budget={budget}
          onChange={setBudget}
          min={BUDGET_MIN}
          max={BUDGET_MAX}
          step={500}
          suggested={SUGGESTED_BUDGET}
        />
      </WhatIfControls>

      {selected && (
        <RiskBalance
          title="Loan vs cost of credit"
          left={{ label: "Loan amount", amountZar: deferredInput.principalZar }}
          right={{ label: "Cost of credit, over the term", amountZar: selected.totalCostZar }}
          caption={`${formatZar(selected.totalRepayableZar)} repayable over ${formatTerm(deferredInput.termMonths)}. Includes upfront initiation. Registration, transfer and insurance are extra.`}
        />
      )}

      {options.length === 0 ? (
        <p className="text-body text-ink-muted">
          No matching fee schedule. Ask to check my home loan quote using your own terms.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {options.map((option) => (
            <LiveOptionRow
              key={option.offerId}
              title={option.lender}
              subtitle={budgetSubtitle(option.withinBudget)}
              amount={formatZar(option.monthlyTotalZar)}
              amountNote={`${option.annualRatePct}% prime`}
              selected={option.offerId === selected?.offerId}
              selectionId={selectionId}
              onSelect={() => setSelectedId(option.offerId)}
              provider={option.lender}
            />
          ))}
        </div>
      )}

      {selected && (
        <>
          <SelectedDetailShell>
            <CatchCard text={selected.finePrintCatch} />
            <DetailCard
              rows={[
                {
                  label: "Cost of credit",
                  value: formatZar(selected.totalCostZar),
                  warn: true,
                  hint: "Interest and fees over the term. Registration costs are extra.",
                },
                { label: "Upfront initiation fee", value: formatZar(selected.initiationFeeZar) },
                { label: "Prime scenario", value: `${selected.annualRatePct}% a year` },
                { label: "Total repayable", value: formatZar(selected.totalRepayableZar) },
                ...(selected.monthlyFeeZar > 0
                  ? [{ label: "Account fee", value: `${formatZar(selected.monthlyFeeZar)}/mo` }]
                  : []),
              ]}
            />
          </SelectedDetailShell>
          <div>
            <LockQuoteButton
              productId={selected.offerId}
              category="credit"
              liveKind="home-loan"
              provider={selected.lender}
              name={selected.product}
              monthlyZar={selected.monthlyTotalZar}
              inputs={{ ...deferredInput }}
              finePrintCatch={selected.finePrintCatch}
              riskLabel="Cost of credit, over the term"
              riskZar={selected.totalCostZar}
              turnId={turnId}
              disabled={!verified || pending}
            />
          </div>
        </>
      )}
    </div>
  );
}
