"use client";

import { useId, useMemo, useState } from "react";
import { CREDIT_CARD_OFFERS } from "@/lib/data/credit-cards";
import { searchCreditCards } from "@/lib/engine/credit-card";
import { formatZar } from "@/lib/engine/money";
import { Slider } from "@/components/ui/Slider";
import { clamp } from "@/lib/numbers";
import { CatchCard, DetailCard, SelectedDetailShell } from "./DetailCard";
import { LiveOptionRow } from "./LiveOptionRow";
import { LockQuoteButton } from "./LockQuoteButton";
import { WhatIfControls } from "./WhatIfControls";
import {
  draftNumber,
  draftString,
  liveDraftKey,
  useScenarioDraft,
  useDeferredSnapshot,
  usePersistLiveDraft,
} from "./useLiveDraft";

export interface CreditCardLimitLiveInput {
  desiredLimitZar: number;
}

const LIMIT_MIN = 500;
const LIMIT_MAX = Math.max(...CREDIT_CARD_OFFERS.map((offer) => offer.maxLimitZar ?? 0));

/** Recomputes which banks can offer a wanted limit as the limit changes. */
export function CreditCardLimitLivePanel({
  initial,
  turnId,
  verified = true,
}: {
  initial: CreditCardLimitLiveInput;
  turnId?: string | null;
  verified?: boolean;
}) {
  const draftKey = liveDraftKey(turnId, "creditCardLimit");
  const draft = useScenarioDraft(draftKey);
  const [limit, setLimit] = useState(() =>
    draftNumber(
      draft,
      "limit",
      clamp(initial.desiredLimitZar, LIMIT_MIN, LIMIT_MAX),
      LIMIT_MIN,
      LIMIT_MAX,
    ),
  );
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    draftString(draft, "selectedId", null),
  );
  const selectionId = useId();
  usePersistLiveDraft(draftKey, { limit, selectedId });

  const reset = () => {
    setLimit(clamp(initial.desiredLimitZar, LIMIT_MIN, LIMIT_MAX));
    setSelectedId(null);
  };

  // Memoised snapshot priced via the shared deferred helper: the slider
  // binds immediate state, the search and lock evidence read the deferred
  // copy.
  const searchInput = useMemo(() => ({ desiredLimitZar: limit }), [limit]);
  const { snapshot: deferredInput, pending } = useDeferredSnapshot(searchInput);
  const result = useMemo(() => searchCreditCards(deferredInput), [deferredInput]);
  const options = result.options;
  const selected = options.find((option) => option.offerId === selectedId) ?? options[0];
  const changed =
    limit !== clamp(initial.desiredLimitZar, LIMIT_MIN, LIMIT_MAX) || selectedId !== null;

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
              <span className="figure text-ink">{formatZar(selected.monthlyFeeZar)}/mo</span>
              <span className="text-ink-subtle"> account fee, </span>
              <span className="figure text-ink">personalised</span>
              <span className="text-ink-subtle"> interest</span>
            </>
          ) : null
        }
        onReset={reset}
      >
        <Slider
          label="Card limit"
          value={limit}
          min={LIMIT_MIN}
          max={LIMIT_MAX}
          step={500}
          onChange={setLimit}
          format={formatZar}
          numeric
        />
      </WhatIfControls>

      {options.length === 0 ? (
        <p className="text-body text-ink-muted">
          No card in this dataset can offer that limit. Try a smaller limit.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {options.map((option) => (
            <LiveOptionRow
              key={option.offerId}
              title={`${option.lender} ${option.product}`}
              subtitle={option.highlight}
              amount={formatZar(option.monthlyFeeZar)}
              amountNote="account fee a month"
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
                  label: "Account fee",
                  value: `${formatZar(selected.monthlyFeeZar)}/mo`,
                  warn: true,
                  hint: "Before interest on amounts you spend.",
                },
                { label: "Interest rate", value: "Personalised" },
                {
                  label: "Credit limit",
                  value: selected.maxLimitZar
                    ? "Up to " + formatZar(selected.maxLimitZar)
                    : "On assessment",
                },
                ...(selected.firstYearZar !== undefined
                  ? [
                      {
                        label: "First year including opening",
                        value: formatZar(selected.firstYearZar),
                      },
                    ]
                  : []),
              ]}
            />
          </SelectedDetailShell>
          <div>
            <LockQuoteButton
              productId={selected.offerId}
              category="credit"
              liveKind="credit-card-limit"
              provider={selected.lender}
              name={selected.product}
              monthlyZar={selected.monthlyFeeZar}
              inputs={{ ...deferredInput }}
              finePrintCatch={selected.finePrintCatch}
              riskLabel="Account fee a month"
              riskZar={selected.monthlyFeeZar}
              turnId={turnId}
              disabled={!verified || pending}
            />
          </div>
        </>
      )}
    </div>
  );
}
