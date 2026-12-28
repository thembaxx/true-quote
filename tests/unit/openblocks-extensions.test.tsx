// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { CREDIT_OFFERS } from "@/lib/data/credit-offers";
import { HOME_LOAN_OFFERS } from "@/lib/data/home-loans";
import { INSURANCE_PLANS } from "@/lib/data/insurance-plans";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import {
  runBondRateShock,
  runExcessTradeoff,
  runLoanExplorer,
  runMedicalBreakeven,
} from "@/lib/micro-tool";
import { formatZar } from "@/lib/engine/money";
import {
  getReplyBlocksPrompt,
  REPLY_BLOCKS_PROMPT_MARKER,
  withReplyBlocksPrompt,
} from "@/lib/reply-block-prompt";
import {
  followsPreviousPrefix,
  REPLY_BLOCK_CATALOG,
  sanitizeTurnChoices,
} from "@/lib/reply-blocks";
import { replyTextWithBlocks } from "@/lib/reply-text";
import { TurnStateProvider } from "@/components/turn-state-context";
import { InlineReplyBlock } from "@/components/InlineReplyBlock";
import { MicroTool } from "@/components/MicroTool";
import { Units } from "@/components/ui/Units";
import { Ring } from "@/components/ui/Ring";
import { ChartCard } from "@/components/cards/ChartCard";

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

const norm = (s: string | null | undefined) => (s ?? "").replace(/\u00a0/g, " ");

describe("reply-block prompt & security guards", () => {
  it("appends the versioned marker once without embedding copyable example blocks", () => {
    const prompt = withReplyBlocksPrompt("Base rules", "standard");
    expect(prompt).toContain(REPLY_BLOCKS_PROMPT_MARKER);
    expect(withReplyBlocksPrompt(prompt, "extended")).toBe(prompt);
    for (const entry of REPLY_BLOCK_CATALOG) {
      expect(prompt).toContain(entry.kind);
    }
    // Anti-parroting rule: prompt must not contain closed runnable ```quotedesk fences.
    expect(getReplyBlocksPrompt("extended")).not.toMatch(/```quotedesk[\s\S]*```/);
  });

  it("filters untrusted state snapshots and enforces prefix continuity", () => {
    const clean = sanitizeTurnChoices({
      gpVisits: 6,
      chronic: true,
      mode: "annual",
      __proto__: { evil: 1 },
      constructor: "bad",
      nanVal: Number.NaN,
      huge: "x".repeat(500),
    });
    expect(clean).toEqual({ gpVisits: 6, chronic: true, mode: "annual" });

    const prev =
      '{"kind":"control","key":"gpVisits","label":"Visits","min":0,"max":12,"initial":4}';
    expect(followsPreviousPrefix(prev, prev.slice(0, -1) + ',"step":1}')).toBe(true);
    expect(followsPreviousPrefix(prev, prev.slice(0, 24))).toBe(true);
    expect(followsPreviousPrefix(prev, '{"kind":"bad-kind"}')).toBe(false);

    // Multi-line streaming directive fence keeps partial JSON tail while stripping outside patch lines.
    const streamingRaw = [
      '{"op":"add","path":"/root","value":"x"}',
      "Prose stays.",
      "```quotedesk",
      '{"kind": "control",',
      '  "key": "gpVisits"',
    ].join("\n");
    const preserved = replyTextWithBlocks(streamingRaw);
    expect(preserved).not.toContain('"op":"add"');
    expect(preserved).toContain('"key": "gpVisits"');
  });
});

describe("expanded engine-backed micro-tools", () => {
  it("computes real figures and finePrintCatch for loan, bond shock, excess, and medical breakeven", () => {
    const credit = CREDIT_OFFERS.find((offer) => offer.lender === "Nedbank")!;
    const loan = runLoanExplorer({
      offerId: credit.id,
      principalZar: credit.minPrincipalZar,
      termMonths: Math.min(24, credit.maxTermMonths),
      monthlyBudgetZar: 10000,
    });
    expect(loan).not.toBeNull();
    expect(loan!.finePrintCatch).toContain(credit.finePrintCatch);
    expect(loan!.monthlyTotalZar).toBeGreaterThan(0);

    const bond = HOME_LOAN_OFFERS[0]!;
    const shock = runBondRateShock({
      offerId: bond.id,
      principalZar: bond.minPrincipalZar,
      termMonths: bond.minTermMonths,
      rateDeltaPct: 2,
    });
    expect(shock).not.toBeNull();
    expect(shock!.monthlyDeltaZar).toBeGreaterThan(0);

    const devicePlans = INSURANCE_PLANS.filter((p) => p.product === "phone");
    const excess = runExcessTradeoff({
      planA: devicePlans[0]!.id,
      planB: devicePlans[1]?.id,
      sumInsuredZar: 6000,
      ageYears: 34,
    });
    expect(excess).not.toBeNull();
    expect(excess!.rows[0]!.excessToAnnualPct).toBeGreaterThanOrEqual(0);

    const breakeven = runMedicalBreakeven({
      planA: MEDICAL_PLANS[0]!.id,
      planB: MEDICAL_PLANS[1]!.id,
      gpVisitsPerYear: 4,
    });
    expect(breakeven).not.toBeNull();
    expect(breakeven!.first.annualTotalZar).toBeGreaterThan(0);
  });
});

describe("Units, Ring, ChartCard scrubber, and grouped InlineReplyBlock", () => {
  it("renders accessible Units grid and compact Ring progress", () => {
    const { container } = render(
      <>
        <Units label="Waiting period" value={6} max={12} baseline={3} unit="months" />
        <Ring label="Budget used" value={3000} max={4000} tone="catch" />
      </>,
    );
    expect(screen.getByRole("img", { name: "Waiting period: 6 of 12 months" })).toBeTruthy();
    expect(container.querySelectorAll('[data-fill="baseline"]')).toHaveLength(3);
    expect(container.querySelectorAll('[data-fill="active"]')).toHaveLength(3);
    expect(container.querySelectorAll('[data-fill="empty"]')).toHaveLength(6);
    expect(screen.getByRole("img", { name: "Budget used: 75%" })).toBeTruthy();
    expect(container.querySelector("circle[pathLength='100']")).toBeTruthy();
  });

  it("lets ChartCard range scrubber inspect unthinned intermediate points", () => {
    const points = Array.from({ length: 24 }, (_, index) => ({
      label: `Month ${index}`,
      valueZar: 100000 - index * 2000,
    }));
    render(<ChartCard title="Loan balance" points={points} />);
    const scrubber = screen.getByRole("slider", { name: "Loan balance scrubber" });
    fireEvent.change(scrubber, { target: { value: "2" } });
    expect(norm(screen.getByRole("status").textContent)).toContain("Month 2");
    expect(norm(screen.getByRole("status").textContent)).toContain(norm(formatZar(96000)));
  });

  it("shares reactive switch/tabs/stepper state across a group and resets with one tap", () => {
    const onState = vi.fn();
    const credit = CREDIT_OFFERS.find((offer) => offer.lender === "Nedbank")!;
    const spec = {
      kind: "group",
      layout: "grid",
      minColPx: 220,
      label: "Loan controls",
      items: [
        {
          kind: "control",
          controlType: "tabs",
          key: "termMonths",
          label: "Repayment term",
          initial: Math.min(24, credit.maxTermMonths),
          options: [
            { label: "12 months", value: 12 },
            { label: "24 months", value: Math.min(24, credit.maxTermMonths) },
          ],
        },
        {
          kind: "control",
          controlType: "switch",
          key: "includeFees",
          label: "Highlight fees",
          initial: false,
        },
        {
          kind: "loan-explorer",
          offerId: credit.id,
          principalZar: credit.minPrincipalZar,
          termMonths: Math.min(24, credit.maxTermMonths),
          termKey: "termMonths",
        },
        {
          kind: "reset",
          label: "Reset term",
          defaults: { termMonths: Math.min(24, credit.maxTermMonths), includeFees: false },
        },
      ],
    };

    render(
      <TurnStateProvider turnId="group-test" onState={onState} persistDraft>
        <InlineReplyBlock
          part={{ kind: "block", id: "b0", code: JSON.stringify(spec), pending: false }}
        />
      </TurnStateProvider>,
    );

    expect(screen.getByRole("group", { name: "Loan controls" })).toBeTruthy();
    expect(screen.getByText(credit.finePrintCatch, { exact: false })).toBeTruthy();

    fireEvent.click(screen.getByRole("radio", { name: "12 months" }));
    fireEvent.click(screen.getByRole("switch", { name: "Highlight fees" }));
    expect(onState).toHaveBeenCalledWith(
      expect.objectContaining({ termMonths: 12, includeFees: true }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Reset term" }));
    expect(onState).toHaveBeenLastCalledWith(
      expect.objectContaining({
        termMonths: Math.min(24, credit.maxTermMonths),
        includeFees: false,
      }),
    );
  });

  it("renders MicroTool with real scheme names and leads with the catch", () => {
    const [planA, planB] = MEDICAL_PLANS;
    render(<MicroTool planA={planA!.id} planB={planB!.id} />);
    const nameEl = screen.getByText(`${planA!.scheme} ${planA!.plan}`);
    const catchEl = screen.getByText(planA!.finePrintCatch);
    expect(nameEl).toBeTruthy();
    expect(catchEl).toBeTruthy();
    expect(screen.getByRole("slider").getAttribute("aria-valuetext")).toContain("4 GP visits");
  });
});
