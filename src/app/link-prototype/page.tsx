"use client";

import { useState } from "react";
import { ProductComparisonCard } from "@/components/cards/ProductComparisonCard";
import { LiveOptionRow } from "@/components/live/LiveOptionRow";
import { Button } from "@/components/ui/Button";
import { ContactConsent } from "@/components/ui/ContactConsent";
import { IntakeField } from "@/components/intake/IntakeField";
import { Figure } from "@/components/ui/Figure";
import { QuoteRow } from "@/components/ui/QuoteRow";
import { Sheet } from "@/components/ui/Sheet";

/**
 * Design prototype (not linked from navigation): Link-based quote rows and
 * consent sheet on the Link tokens in globals.css. Figures are
 * principal-member premiums from src/lib/data/medical-schemes.ts; catches
 * are shortened from that file's finePrintCatch. Layout only — no quote is
 * computed or sent from this page.
 */
export default function LinkPrototypePage() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [decision, setDecision] = useState<"approved" | "declined" | null>(null);
  const [livePick, setLivePick] = useState("bonitas");
  const rollValues = ["R1 734", "R2 040", "R2 161", "R12 040"];
  const [rollIdx, setRollIdx] = useState(1);
  const [income, setIncome] = useState<number | undefined>(20000);
  const [fieldInvalid, setFieldInvalid] = useState(false);

  const decide = (value: "approved" | "declined") => {
    setDecision(value);
    setSheetOpen(false);
  };

  return (
    <main className="mx-auto w-full max-w-[430px] px-4 py-8">
      <h1 className="text-title-1 font-semibold leading-[1.02] tracking-[-0.03em]">
        Link surfaces, prototyped
      </h1>
      <p className="mt-3 text-callout leading-relaxed text-ink-muted">
        Quote rows and a consent sheet built on the Link tokens now in the theme. Amounts are
        principal-member premiums from the rate table; this page sends nothing.
      </p>

      <h2 className="mt-8 text-title-3 font-semibold tracking-[-0.02em]">
        Your latest comparisons
      </h2>
      <section
        aria-label="Example comparison rows"
        className="mt-3 overflow-hidden rounded-card border border-line bg-surface-raised shadow-link-card"
      >
        <ul className="divide-y divide-line">
          <li>
            <QuoteRow
              tile="MM"
              tileClassName="bg-brand-900 text-brand-200"
              catchLine="No day-to-day benefit"
              title="Medihelp MedMove · Hospital-only"
              amountLabel="R1 734"
              amountSuffix="principal / month"
            />
          </li>
          <li>
            <QuoteRow
              tile="BB"
              tileClassName="bg-brand-800 text-brand-50"
              catchLine="R0 day-to-day benefit"
              title="Bonitas BonStart Plus · Hospital-only"
              amountLabel="R2 040"
              amountSuffix="principal / month"
            />
          </li>
          <li>
            <QuoteRow
              tile="DH"
              tileClassName="bg-brand-25 text-brand-700"
              catchLine="Partial GP and specialist cover"
              title="Discovery Health Essential Smart · Saver"
              amountLabel="R2 161"
              amountSuffix="principal / month"
            />
          </li>
        </ul>
      </section>
      <p className="mt-2 text-caption leading-relaxed text-ink-subtle">
        Catch first by design: GP and specialist visits are paid in full by you on the first two
        rows (rate-table fine print).
      </p>

      <h2 className="mt-8 text-title-3 font-semibold tracking-[-0.02em]">Real card, migrated</h2>
      <p className="mt-1 text-callout leading-relaxed text-ink-muted">
        The production card with phase-2 changes: 48px tile, catch before the figure.
      </p>
      <div className="mt-3">
        <ProductComparisonCard
          productId="bonitas-bonstart-plus"
          category="medical"
          provider="Bonitas"
          name="BonStart Plus"
          monthlyZar={2040}
          highlight="Strong in-hospital cover with a lower monthly premium."
          finePrintCatch="Hospital-focused: R0 day-to-day benefit. GP and specialist visits are paid in full by you, and day-clinic cover pays 80% of the scheme rate."
          rank={1}
        />
      </div>

      <h2 className="mt-8 text-title-3 font-semibold tracking-[-0.02em]">Live option rows</h2>
      <div className="mt-3 flex flex-col gap-2.5">
        <LiveOptionRow
          title="Bonitas BonStart Plus"
          subtitle="Hospital-only · principal member"
          amount="R2 040"
          amountNote="per month"
          selected={livePick === "bonitas"}
          selectionId="proto-live"
          onSelect={() => setLivePick("bonitas")}
        />
        <LiveOptionRow
          title="Medihelp MedMove"
          subtitle="Hospital-only · principal member"
          amount="R1 734"
          amountNote="per month"
          selected={livePick === "medihelp"}
          selectionId="proto-live"
          onSelect={() => setLivePick("medihelp")}
        />
      </div>

      <h2 className="mt-8 text-title-3 font-semibold tracking-[-0.02em]">Amount roller</h2>
      <p className="mt-1 text-callout leading-relaxed text-ink-muted">
        Figures roll digit-by-digit (Link’s animated amount) instead of counting through values that
        were never priced. Try the last step for a thousands-boundary change.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-4 rounded-card border border-line bg-surface-raised p-4 shadow-link-widget">
        <Figure value={rollValues[rollIdx]} size="figure" post="/ month" />
        <span className="flex gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={rollIdx === 0}
            onClick={() => setRollIdx(rollIdx - 1)}
          >
            Lower
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={rollIdx === rollValues.length - 1}
            onClick={() => setRollIdx(rollIdx + 1)}
          >
            Higher
          </Button>
        </span>
      </div>

      <h2 className="mt-8 text-title-3 font-semibold tracking-[-0.02em]">Intake field</h2>
      <p className="mt-1 text-callout leading-relaxed text-ink-muted">
        55px field height. Toggle the error to see the Link shake — the message always accompanies
        it.
      </p>
      <div className="mt-3">
        <p className="text-callout font-medium text-ink">Monthly income</p>
        <div className="mt-2">
          <IntakeField
            id="monthlyIncome"
            value={income}
            invalid={fieldInvalid}
            onChange={(value) => setIncome(typeof value === "number" ? value : undefined)}
          />
        </div>
        {fieldInvalid && (
          <p role="alert" className="mt-2 text-callout text-warn">
            Enter a monthly income above R0.
          </p>
        )}
        <Button
          variant="secondary"
          size="sm"
          className="mt-3"
          aria-pressed={fieldInvalid}
          onClick={() => setFieldInvalid(!fieldInvalid)}
        >
          {fieldInvalid ? "Clear error" : "Make invalid"}
        </Button>
      </div>

      <section className="mt-8 rounded-card bg-brand-900 p-5 text-white shadow-link-card">
        <h2 className="text-title-3 font-semibold tracking-[-0.02em]">Dark surface</h2>
        <p className="mt-2 text-callout leading-relaxed text-white/80">
          Link’s deep-green band with the green pill carrying ink text.
        </p>
        <Button
          variant="primary"
          size="md"
          className="mt-4 h-14 w-full rounded-full"
          onClick={() => setSheetOpen(true)}
        >
          Ask Bonitas to contact me
        </Button>
      </section>

      <div className="mt-6">
        <Button
          variant="secondary"
          size="md"
          className="h-14 w-full"
          onClick={() => setSheetOpen(true)}
        >
          Review consent first
        </Button>
        {decision === "approved" ? (
          <p role="status" className="mt-3 text-callout leading-relaxed text-verify">
            Approved (prototype) — in the live flow, this is where your details go to Bonitas.
            Nothing was sent from this page.
          </p>
        ) : null}
        {decision === "declined" ? (
          <p role="status" className="mt-3 text-callout leading-relaxed text-ink-muted">
            Declined — nothing shared. This is the exit the sheet is designed around.
          </p>
        ) : null}
      </div>

      <Sheet open={sheetOpen} onClose={() => setSheetOpen(false)} title="Share my contact details?">
        <ContactConsent
          heading="Bonitas may contact you about BonStart Plus"
          lines={[
            { label: "Provider", value: "Bonitas" },
            { label: "Main catch", value: "R0 day-to-day benefit", emphasis: true },
            { label: "Premium", value: "R2 040 / month" },
            { label: "Basis", value: "Principal member" },
          ]}
          onApprove={() => decide("approved")}
          onDecline={() => decide("declined")}
        />
      </Sheet>
    </main>
  );
}
