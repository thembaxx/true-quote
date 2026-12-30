"use client";

import { useId, useMemo, useState } from "react";
import { searchCredit } from "@/lib/engine/credit";
import { formatZar, toCents, toZar } from "@/lib/engine/money";
import { Slider } from "@/components/ui/Slider";
import { clamp } from "@/lib/numbers";
import type { Profile } from "@/lib/profile";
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

export interface CreditLiveInput {
  principalZar: number;
  termMonths: number;
  monthlyBudgetZar?: number;
}

const PRINCIPAL_MIN = 1000;
const PRINCIPAL_MAX = 500000;
const TERM_MIN = 6;
const TERM_MAX = 72;
const BUDGET_MIN = 500;
const BUDGET_MAX = 20000;
const SUGGESTED_BUDGET = 3000;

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
  const draftKey = liveDraftKey(turnId, "credit");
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
  const { options } = useMemo(() => searchCredit(deferredInput), [deferredInput]);
  const changed =
    principal !== clamp(initial.principalZar, PRINCIPAL_MIN, PRINCIPAL_MAX) ||
    term !== clamp(initial.termMonths, TERM_MIN, TERM_MAX) ||
    budget !==
      (initial.monthlyBudgetZar === undefined
        ? null
        : clamp(initial.monthlyBudgetZar, BUDGET_MIN, BUDGET_MAX)) ||
    selectedId !== null;

  const selected = options.find((option) => option.offerId === selectedId) ?? options[0];
  const totalRepayableZar = selected
    ? toZar(toCents(deferredInput.principalZar) + toCents(selected.totalCostZar))
    : 0;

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
          step={1000}
          onChange={setPrincipal}
          format={formatZar}
          numeric
        />
        <Slider
          label="Term"
          value={term}
          min={TERM_MIN}
          max={TERM_MAX}
          step={6}
          onChange={setTerm}
          format={formatTerm}
          numeric={{ suffix: "months" }}
        />
        <BudgetControl
          budget={budget}
          onChange={setBudget}
          min={BUDGET_MIN}
          max={BUDGET_MAX}
          step={100}
          suggested={SUGGESTED_BUDGET}
        />
      </WhatIfControls>

      {selected && (
        <RiskBalance
          title="Principal vs cost of credit"
          left={{ label: "Principal", amountZar: deferredInput.principalZar }}
          right={{ label: "Cost of credit", amountZar: selected.totalCostZar }}
          caption={`${formatZar(totalRepayableZar)} repayable over ${formatTerm(deferredInput.termMonths)}. Cost of credit is interest, NCA-capped fees and credit life.`}
        />
      )}

      {options.length === 0 ? (
        <p className="text-body text-ink-muted">
          No offer in this dataset covers that amount over that term. Try a smaller loan or a longer
          term.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {options.map((option) => (
            <LiveOptionRow
              key={option.offerId}
              title={`${option.lender} ${option.product}`}
              subtitle={budgetSubtitle(option.withinBudget)}
              amount={formatZar(option.monthlyTotalZar)}
              amountNote={`${option.annualRatePct}% a year`}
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
                  hint: "Interest, NCA-capped fees and credit life over the term.",
                },
                { label: "Interest rate", value: `${selected.annualRatePct}% a year` },
                {
                  label: "Service fee",
                  value: `${formatZar(selected.monthlyServiceFeeZar)}/mo`,
                },
                {
                  label: "Credit life",
                  value: "Excluded until quoted",
                },
                { label: "Initiation fee", value: formatZar(selected.initiationFeeZar) },
              ]}
            />
            {profile.selfEmployed && (
              <p className="px-1 text-footnote text-ink-muted">
                Self-employed income is assessed on bank statements and tax returns, and some
                lenders price that risk differently.
              </p>
            )}
          </SelectedDetailShell>
          <div>
            <LockQuoteButton
              productId={selected.offerId}
              category="credit"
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
