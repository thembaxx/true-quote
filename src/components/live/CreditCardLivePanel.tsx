"use client";

import { useId, useMemo, useState } from "react";
import { searchCreditCard } from "@/lib/engine/credit-card";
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

export interface CreditCardLiveInput {
  balanceZar: number;
  monthlyPaymentZar: number;
  monthlyBudgetZar?: number;
}

const BALANCE_MIN = 500;
const BALANCE_MAX = 1000000;
const PAYMENT_MIN = 100;
const PAYMENT_MAX = 50000;
const BUDGET_MIN = 500;
const BUDGET_MAX = 50000;
const SUGGESTED_BUDGET = 3000;

/** Recomputes card payoff time and cost as balance, payment and budget change. */
export function CreditCardLivePanel({
  initial,
  turnId,
  verified = true,
}: {
  initial: CreditCardLiveInput;
  turnId?: string | null;
  verified?: boolean;
}) {
  // The payment ceiling stretches to whatever the turn actually stated, so a
  // large payoff payment is never silently clamped to the usual range.
  const paymentMax = Math.max(PAYMENT_MAX, initial.monthlyPaymentZar);
  const draftKey = liveDraftKey(turnId, "creditCard");
  const draft = useScenarioDraft(draftKey);
  const [balance, setBalance] = useState(() =>
    draftNumber(
      draft,
      "balance",
      clamp(initial.balanceZar, BALANCE_MIN, BALANCE_MAX),
      BALANCE_MIN,
      BALANCE_MAX,
    ),
  );
  const [payment, setPayment] = useState(() =>
    draftNumber(
      draft,
      "payment",
      clamp(initial.monthlyPaymentZar, PAYMENT_MIN, paymentMax),
      PAYMENT_MIN,
      paymentMax,
    ),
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
  usePersistLiveDraft(draftKey, { balance, payment, budget, selectedId });

  const reset = () => {
    setBalance(clamp(initial.balanceZar, BALANCE_MIN, BALANCE_MAX));
    setPayment(clamp(initial.monthlyPaymentZar, PAYMENT_MIN, paymentMax));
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
      balanceZar: balance,
      monthlyPaymentZar: payment,
      ...(budget === null ? {} : { monthlyBudgetZar: budget }),
    }),
    [balance, payment, budget],
  );
  const { snapshot: deferredInput, pending } = useDeferredSnapshot(searchInput);
  const result = useMemo(() => searchCreditCard(deferredInput), [deferredInput]);
  const options = result.options;
  const changed =
    balance !== clamp(initial.balanceZar, BALANCE_MIN, BALANCE_MAX) ||
    payment !== clamp(initial.monthlyPaymentZar, PAYMENT_MIN, paymentMax) ||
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
              <span className="figure text-ink">{selected.monthsToSettle} months</span>
              <span className="text-ink-subtle"> to settle, </span>
              <span className="figure text-catch">{formatZar(selected.totalCostZar)}</span>
              <span className="text-ink-subtle"> cost</span>
            </>
          ) : null
        }
        onReset={reset}
      >
        <Slider
          label="Card balance"
          value={balance}
          min={BALANCE_MIN}
          max={BALANCE_MAX}
          step={500}
          onChange={setBalance}
          format={formatZar}
          numeric
        />
        <Slider
          label="Monthly payment"
          value={payment}
          min={PAYMENT_MIN}
          max={paymentMax}
          step={100}
          onChange={setPayment}
          format={formatZar}
          numeric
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
          title="Balance vs cost to settle"
          left={{ label: "Balance today", amountZar: deferredInput.balanceZar }}
          right={{ label: "Interest and fees to settle", amountZar: selected.totalCostZar }}
          caption={`${formatZar(selected.totalRepayableZar)} paid over ${selected.monthsToSettle} months at ${formatZar(deferredInput.monthlyPaymentZar)} a month, spending nothing more.`}
        />
      )}

      {options.length === 0 ? (
        <p className="text-body text-ink-muted">
          {result.neverSettlesCount > 0
            ? "That payment does not cover the interest and fees, so the balance never settles. Pay more each month and it will."
            : "No card in this dataset covers that balance. Try a smaller balance."}
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {options.map((option) => (
            <LiveOptionRow
              key={option.offerId}
              title={`${option.lender} ${option.product}`}
              subtitle={budgetSubtitle(option.withinBudget)}
              amount={formatZar(option.totalCostZar)}
              amountNote={`${option.monthsToSettle} months to settle`}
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
                  label: "Cost to settle",
                  value: formatZar(selected.totalCostZar),
                  warn: true,
                  hint: "Interest and account fees while paying the fixed amount every month.",
                },
                { label: "Interest rate", value: `${selected.annualRatePct}% a year` },
                { label: "Account fee", value: `${formatZar(selected.monthlyFeeZar)}/mo` },
                { label: "Monthly payment", value: formatZar(selected.monthlyPaymentZar) },
                { label: "Total paid", value: formatZar(selected.totalRepayableZar) },
              ]}
            />
          </SelectedDetailShell>
          <div>
            <LockQuoteButton
              productId={selected.offerId}
              category="credit"
              liveKind="credit-card"
              provider={selected.lender}
              name={selected.product}
              monthlyZar={selected.monthlyPaymentZar}
              inputs={{ ...deferredInput }}
              finePrintCatch={selected.finePrintCatch}
              riskLabel="Cost to settle"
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
