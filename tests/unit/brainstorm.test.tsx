// @vitest-environment jsdom
// New planning tools: the rate-row trail, known gaps, catch-first sharing,
// household move previews, shelf keep-one/offline/rate notices, the calm
// figure update marker, and the restored-draft prompt.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CompareSavedSheet } from "@/components/CompareSavedSheet";
import { IntentBar, COMPOSER_DRAFT_KEY } from "@/components/IntentBar";
import { QuoteProvider } from "@/components/quote-context";
import { Figure } from "@/components/ui/Figure";
import { knownGaps } from "@/lib/data-gaps";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { householdPreview } from "@/lib/household-preview";
import type { InlineOffer } from "@/lib/inline-result";
import { rateCardFor } from "@/lib/rate-history";
import { formatRateDate, rateRowFacts, savedQuoteRateNotice } from "@/lib/rate-facts";
import {
  groupSavedQuotes,
  readSavedQuotes,
  writeSavedQuotes,
  type SavedQuote,
} from "@/lib/saved-quotes";
import { planShareText } from "@/lib/share-plan";
import { formatZar } from "@/lib/engine/money";

function stubMatchMedia() {
  (window as unknown as { matchMedia: unknown }).matchMedia = vi.fn((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }));
}

beforeEach(() => {
  stubMatchMedia();
});

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  window.localStorage.clear();
  Object.defineProperty(navigator, "onLine", { value: true, configurable: true });
});

const PLAN = "bonitas-bonstart-plus";

describe("rate facts and saved rate notices", () => {
  it("formats effective dates without runtime locale differences", () => {
    expect(formatRateDate("2026-12-01")).toBe("1 Dec 2026");
    expect(formatRateDate("bad")).toBe("bad");
  });

  it("lists the exact rate-row fields plus publisher, source, effective date and version", () => {
    const source = rateCardFor(PLAN);
    expect(source).not.toBeNull();
    const facts = rateRowFacts(PLAN);
    const labels = facts.map((fact) => fact.label);
    expect(labels).toContain("Principal member a month");
    expect(labels).toContain("Publisher");
    expect(labels).toContain("Source");
    expect(labels).toContain("Effective");
    expect(labels).toContain("Version");
    expect(facts.find((fact) => fact.label === "Publisher")?.value).toBe(source?.publisher);
    expect(facts.find((fact) => fact.label === "Version")?.value).toBe(
      source?.meta.rateCardVersion,
    );
    expect(facts.find((fact) => fact.label === "Effective")?.value).toBe(
      formatRateDate(source?.meta.effectiveFrom ?? ""),
    );
    expect(rateRowFacts("not-a-product")).toEqual([]);
  });

  it("stays silent for a current save or one without a snapshot, and flags an old one", () => {
    const source = rateCardFor(PLAN)!;
    const current = {
      productId: PLAN,
      rateCardVersion: source.meta.rateCardVersion,
      effectiveFrom: source.meta.effectiveFrom,
    };
    expect(savedQuoteRateNotice(current)).toBeNull();
    expect(savedQuoteRateNotice({ productId: PLAN })).toBeNull();
    expect(savedQuoteRateNotice({ ...current, effectiveFrom: "2020-01-01" })).toContain(
      "Reopen to check current terms.",
    );
    expect(
      savedQuoteRateNotice({
        productId: "gone-product",
        rateCardVersion: "old",
        effectiveFrom: "2026-01-01",
      }),
    ).toBe("This product is no longer in the current rate table");
  });
});

describe("known data gaps", () => {
  it("names what medical rate tables cannot confirm", () => {
    const gaps = knownGaps(PLAN, "medical");
    const labels = gaps.map((gap) => gap.label);
    expect(labels).toContain("Hospital network membership");
    expect(labels).toContain("Individual underwriting");
    const plan = MEDICAL_PLANS.find((candidate) => candidate.id === PLAN);
    if (!plan?.waitingPeriodNote) expect(labels).toContain("Waiting periods");
    if (!plan?.dayToDayNote) expect(labels).toContain("Day-to-day limits");
  });

  it("names indicative-rate gaps for insurance and credit", () => {
    expect(knownGaps("outsurance-car", "insurance").map((gap) => gap.label)).toContain(
      "Final premium",
    );
    expect(knownGaps("capitec-personal-loan", "credit").map((gap) => gap.label)).toContain(
      "Final rate",
    );
  });
});

describe("share plan summary", () => {
  it("is catch-first, carries the rate source, and drops private fields", () => {
    const source = rateCardFor(PLAN)!;
    const text = planShareText({
      productId: PLAN,
      provider: "Bonitas",
      name: "BonStart Plus",
      monthlyZar: 1234,
      finePrintCatch: "Network rules apply.",
      privateNote: "SECRET NOTE",
      household: "SECRET HOUSEHOLD",
    } as Parameters<typeof planShareText>[0]);
    expect(text.split("\n")[0]).toContain("Bonitas BonStart Plus");
    expect(text.split("\n")[1]).toBe("The catch: Network rules apply.");
    expect(text).toContain(`${formatZar(1234)} a month`);
    expect(text).toContain(source.meta.rateCardVersion);
    expect(text).not.toContain("SECRET");
  });

  it("says so plainly when no catch is recorded", () => {
    const text = planShareText({
      productId: "not-a-product",
      provider: "Scheme",
      name: "Plan",
      monthlyZar: 100,
    });
    expect(text).toContain("The catch: Not stated in this comparison.");
  });
});

describe("household change preview", () => {
  const offers = [
    {
      productId: PLAN,
      category: "medical",
      provider: "Bonitas",
      name: "BonStart Plus",
    },
    {
      productId: "discovery-essential-smart",
      category: "medical",
      provider: "Discovery Health",
      name: "Essential Smart",
    },
    {
      productId: "outsurance-car",
      category: "insurance",
      provider: "OUTsurance",
      name: "Car cover",
    },
  ] as InlineOffer[];

  it("shows only changed medical premiums, each with old and new amounts", () => {
    const rows = householdPreview(offers, { adults: 1, children: 0 }, { adults: 2, children: 0 });
    expect(rows.map((row) => row.productId)).toEqual([PLAN, "discovery-essential-smart"]);
    for (const row of rows) {
      expect(row.oldZar).toBeGreaterThan(0);
      expect(row.newZar).not.toBe(row.oldZar);
    }
  });

  it("returns nothing when the shape is unchanged", () => {
    expect(
      householdPreview(offers, { adults: 2, children: 1 }, { adults: 2, children: 1 }),
    ).toEqual([]);
  });
});

describe("saved snapshot persistence", () => {
  it("keeps rateCardVersion and effectiveFrom through storage", () => {
    const data = new Map<string, string>();
    const storage = {
      getItem: (key: string) => (data.has(key) ? data.get(key)! : null),
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    };
    const quote: SavedQuote = {
      productId: PLAN,
      category: "medical",
      provider: "Bonitas",
      name: "BonStart Plus",
      monthlyZar: 1234,
      savedAt: Date.now(),
      rateCardVersion: "2026-12",
      effectiveFrom: "2026-12-01",
    };
    writeSavedQuotes(storage, [quote]);
    const read = readSavedQuotes(storage);
    expect(read[0].rateCardVersion).toBe("2026-12");
    expect(read[0].effectiveFrom).toBe("2026-12-01");
  });
});

const QUOTES: SavedQuote[] = [
  {
    productId: "saver",
    category: "medical",
    provider: "Alpha Health",
    name: "Saver Plan",
    monthlyZar: 1000,
    finePrintCatch: "Saver catch stays verbatim.",
    savedAt: 3000,
  },
  {
    productId: "middle",
    category: "medical",
    provider: "Beta Health",
    name: "Middle Plan",
    monthlyZar: 1500,
    finePrintCatch: "Middle catch stays verbatim.",
    savedAt: 2000,
  },
  {
    productId: "top",
    category: "medical",
    provider: "Gamma Health",
    name: "Top Plan",
    monthlyZar: 2000,
    finePrintCatch: "Top catch stays verbatim.",
    savedAt: 1000,
  },
];

function renderShelf(quotes: SavedQuote[], onKeepOnly?: () => void) {
  return render(
    <QuoteProvider onOpen={() => {}} saved={[]} onSave={() => {}} onUnsave={() => {}}>
      <CompareSavedSheet
        open
        onClose={() => {}}
        total={quotes.length}
        groups={groupSavedQuotes(quotes)}
        onRemove={() => {}}
        onKeepOnly={
          onKeepOnly
            ? (_keep, drop) => {
                expect(drop.length).toBeGreaterThan(0);
                onKeepOnly();
              }
            : undefined
        }
        onClear={() => {}}
        onReopen={() => {}}
      />
    </QuoteProvider>,
  );
}

describe("saved shelf keep-one, rate notice and offline state", () => {
  it("keeps one quote and drops the others with their catch shown", () => {
    const onKeepOnly = vi.fn();
    renderShelf(QUOTES, onKeepOnly);

    fireEvent.click(screen.getByRole("button", { name: "Compare and keep one" }));
    expect(screen.getByRole("region", { name: "Keep one saved quote" })).toBeTruthy();
    expect(
      screen.getAllByText("Saver catch stays verbatim.", { exact: false }).length,
    ).toBeGreaterThan(0);

    fireEvent.click(
      screen.getByRole("button", { name: "Keep Alpha Health Saver Plan and remove the others" }),
    );
    expect(onKeepOnly).toHaveBeenCalledTimes(1);
    expect(
      screen.getByText("Kept Saver Plan. Removed 2 other quotes from the shelf."),
    ).toBeTruthy();
  });

  it("keeps the side-by-side matrix for a six-quote group and names its scroll region", () => {
    const six: SavedQuote[] = Array.from({ length: 6 }, (_, index) => ({
      productId: `plan-${index + 1}`,
      category: "medical" as const,
      provider: `Provider ${index + 1}`,
      name: `Plan ${index + 1}`,
      monthlyZar: (index + 1) * 1000,
      finePrintCatch: `Catch ${index + 1} stays visible on its card.`,
      savedAt: 6000 - index,
    }));
    renderShelf(six);

    const region = screen.getByRole("region", {
      name: /Side-by-side figures for these saved quotes/,
    });
    expect(region.tabIndex).toBe(0);
    const table = within(region).getByRole("table", {
      name: "Side-by-side figures for these saved quotes",
    });
    expect(within(table).getAllByRole("columnheader")).toHaveLength(6);
    expect(within(table).getByRole("columnheader", { name: "Provider 6" })).toBeTruthy();
    expect(within(table).getByText(/R6\s000/)).toBeTruthy();
    expect(screen.getByText("Catch 6 stays visible on its card.")).toBeTruthy();
  });

  it("stays readable offline, disables Reopen, dates each check and flags old rates", () => {
    Object.defineProperty(navigator, "onLine", { value: false, configurable: true });
    const source = rateCardFor(PLAN)!;
    const stale: SavedQuote = {
      productId: PLAN,
      category: "medical",
      provider: source.publisher,
      name: "BonStart Plus",
      monthlyZar: 1234,
      finePrintCatch: "Network rules apply.",
      rateCardVersion: "old-version",
      effectiveFrom: "2020-01-01",
      evidence: { kind: "turn", turnId: "turn-1" },
      savedAt: Date.UTC(2026, 11, 15),
    };
    renderShelf([stale]);

    expect(screen.getByText(/You are offline\. Saved quotes stay readable\./)).toBeTruthy();
    expect(screen.getByText("Figures checked 15 Dec 2026")).toBeTruthy();
    expect(
      screen.getByText(/New rates are out since you saved this\. Reopen to check current terms\./),
    ).toBeTruthy();
    const reopen = screen.getByRole("button", { name: /Reopen/ }) as HTMLButtonElement;
    expect(reopen.disabled).toBe(true);
  });
});

describe("calm figure update marker", () => {
  it("announces the new value once it changes, not on first paint", () => {
    const { container, rerender } = render(<Figure value="R1 000" />);
    expect(container.querySelector("[data-figure-updated]")).toBeNull();
    expect(screen.queryByText("Updated to R1 000")).toBeNull();

    rerender(<Figure value="R1 200" />);
    const live = container.querySelector("[data-figure-updated]");
    expect(live?.textContent).toBe("Updated to R1 200");
  });
});

describe("restored draft prompt", () => {
  it("offers the restored draft back with a one-tap clear and never sends", () => {
    window.sessionStorage.setItem(COMPOSER_DRAFT_KEY, "Compare medical aid for 2 adults");
    const onSubmit = vi.fn();
    render(
      <IntentBar
        busy={false}
        streaming={false}
        onSubmit={onSubmit}
        onStop={() => {}}
        dock="docked"
      />,
    );

    expect(screen.getByText("Draft restored from this tab. It was not sent.")).toBeTruthy();
    const field = screen.getByLabelText("Ask a follow-up") as HTMLTextAreaElement;
    expect(field.value).toBe("Compare medical aid for 2 adults");

    fireEvent.click(screen.getByRole("button", { name: "Clear draft" }));
    expect(field.value).toBe("");
    expect(screen.queryByText(/Draft restored from this tab/)).toBeNull();
    expect(window.sessionStorage.getItem(COMPOSER_DRAFT_KEY)).toBeNull();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
