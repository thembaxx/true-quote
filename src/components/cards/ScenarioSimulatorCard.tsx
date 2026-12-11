"use client";

import { motion, useReducedMotion } from "motion/react";
import { Callout } from "@/components/ui/Callout";
import { Figure } from "@/components/ui/Figure";
import { ProviderTile } from "@/components/ui/ProviderMark";
import { useDeckEntranceDelay, useDeckLayoutTransitions } from "@/components/deck-context";
import { formatZar } from "@/lib/engine/money";
import {
  cardEntranceAnimate,
  cardEntranceInitial,
  cardEntranceTransition,
  cardExit,
  spring,
} from "@/lib/motion";
import { useFinePointer } from "@/lib/use-fine-pointer";

/** What a single health event would cost the household, with the benchmark stated. */
export function ScenarioSimulatorCard({
  plan,
  scenario,
  typicalCostZar,
  medicalAidPaysZar,
  outOfPocketZar,
  outOfPocketSharePct,
  caveat,
}: {
  plan: string;
  scenario: string;
  typicalCostZar: number;
  medicalAidPaysZar: number;
  outOfPocketZar: number;
  outOfPocketSharePct?: number;
  caveat: string;
}) {
  const rows = [
    { label: "Benchmark cost", value: formatZar(typicalCostZar), tone: "ink" as const },
    { label: "Scheme pays", value: formatZar(medicalAidPaysZar), tone: "verify" as const },
    {
      label: "Your share",
      value: formatZar(outOfPocketZar),
      tone: outOfPocketZar > 0 ? ("warn" as const) : ("verify" as const),
    },
    ...(outOfPocketSharePct !== undefined
      ? [
          {
            label: "Your share of the bill",
            value: `${outOfPocketSharePct}%`,
            tone: outOfPocketSharePct > 0 ? ("warn" as const) : ("verify" as const),
          },
        ]
      : []),
  ];

  const reduce = useReducedMotion();
  const finePointer = useFinePointer();
  const arriveDelay = useDeckEntranceDelay();
  // Wide-grid filtering/reordering glides this card; see OfferCardShell.
  const wideGrid = useDeckLayoutTransitions();
  const layoutTransitions = wideGrid && !reduce;

  return (
    <motion.article
      data-surface="card"
      data-deck-card=""
      data-entrance-delay={arriveDelay}
      layout={layoutTransitions}
      exit={wideGrid ? cardExit(reduce) : undefined}
      initial={cardEntranceInitial(reduce)}
      animate={cardEntranceAnimate(reduce)}
      whileHover={
        finePointer && !reduce ? { y: -2, transition: { ...spring.gentle, delay: 0 } } : undefined
      }
      transition={cardEntranceTransition(arriveDelay, reduce, layoutTransitions)}
      className="squircle flex h-full flex-col gap-3 rounded-card border border-line bg-shell p-4 shadow-rest"
    >
      {/* Logo first (plans/022), as on the offer cards. */}
      <header>
        <ProviderTile name={plan} size="lg" />
        <div className="mt-2.5 min-w-0">
          <p className="text-caption text-ink-subtle">{scenario}</p>
          <h3 className="mt-1 font-sans text-title-3 font-semibold text-ink">{plan}</h3>
        </div>
      </header>

      <Callout tone="catch">{caveat}</Callout>

      <dl className="flex flex-col divide-y divide-line/70 text-callout">
        {rows.map((row) => (
          <div key={row.label} className="flex items-baseline justify-between gap-4 py-2">
            <dt className="text-ink-muted">{row.label}</dt>
            <dd>
              <Figure value={row.value} size="row" tone={row.tone} />
            </dd>
          </div>
        ))}
      </dl>
    </motion.article>
  );
}
