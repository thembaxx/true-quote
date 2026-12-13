// @vitest-environment jsdom
// The stated-objective cross-category mock: the reader's own objective is
// echoed beside engine-ordered parts copied verbatim, with the unlike-goods
// line closing, and the household panel only mounts it behind its flag.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CrossCategoryMock } from "@/components/CrossCategoryMock";
import { HouseholdLivePanel } from "@/components/live/HouseholdLivePanel";
import { QuoteProvider } from "@/components/quote-context";
import {
  CROSS_CATEGORY_UNLIKE_LINE,
  juxtaposeParts,
  type CrossCategoryPart,
} from "@/lib/cross-category-mock";
import { formatZar } from "@/lib/engine/money";

const PARTS: CrossCategoryPart[] = [
  {
    category: "medical",
    provider: "Alpha Health",
    name: "Saver Plan",
    monthlyZar: 1000,
    annualZar: 12500,
    finePrintCatch: "Network hospitals only.",
  },
  {
    category: "insurance",
    provider: "Beta Cover",
    name: "Car Plus",
    monthlyZar: 500,
    annualZar: 6000,
    finePrintCatch: "Excess applies on every claim.",
  },
  {
    category: "credit",
    provider: "Gamma Bank",
    name: "Home Loan",
    monthlyZar: 2000,
    annualZar: 20100,
    finePrintCatch: "Initiation fee is added.",
  },
];

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  delete process.env.NEXT_PUBLIC_BET_CROSS_CATEGORY;
});

describe("juxtaposeParts", () => {
  it("echoes the trimmed objective first, then verbatim part lines in engine order", () => {
    const lines = juxtaposeParts(PARTS, "  hospital cover first  ");
    expect(lines).not.toBeNull();
    const [objective, medical, insurance, credit, unlike] = lines ?? [];
    expect(objective).toBe("hospital cover first");
    expect(medical).toContain("medical");
    expect(medical).toContain("Alpha Health");
    expect(medical).toContain("Saver Plan");
    expect(medical).toContain(formatZar(1000));
    expect(medical).toContain(formatZar(12500));
    expect(medical).toContain("Network hospitals only.");
    // Engine order is kept, not sorted by value: the cheapest monthly part
    // (insurance) stays second even though a value sort would move it first.
    expect(insurance).toContain("Beta Cover");
    expect(insurance).toContain(formatZar(500));
    expect(credit).toContain("Gamma Bank");
    expect(unlike).toBe(CROSS_CATEGORY_UNLIKE_LINE);
    expect(unlike).toBe(
      "These buy unlike things, so there is no overall rank. The household total is a floor to budget from, not a recommendation.",
    );
  });

  it("returns null for an empty or whitespace objective", () => {
    expect(juxtaposeParts(PARTS, "")).toBeNull();
    expect(juxtaposeParts(PARTS, "   ")).toBeNull();
  });

  it("computes no unit and carries no keys beyond display lines", () => {
    const lines = juxtaposeParts(PARTS, "ward cover");
    expect(lines?.every((line) => typeof line === "string")).toBe(true);
    const joined = (lines ?? []).join(" ");
    expect(joined).not.toContain("per rand");
    expect(joined).not.toContain("coverPer");
    expect(joined).not.toContain("/rand");
  });

  it("omits segments a part does not carry and skips unpriced parts", () => {
    const lines = juxtaposeParts(
      [
        { provider: "Delta", name: "Solo", monthlyZar: 700 },
        { provider: "Unpriced Ltd", name: "No Figure" },
        { monthlyZar: 300, annualZar: 3600, finePrintCatch: "Only a catch." },
      ],
      "simple cover",
    );
    expect(lines).toHaveLength(4);
    expect(lines?.[1]).toContain("Delta");
    expect(lines?.[1]).toContain(formatZar(700));
    expect(lines?.[1]).not.toContain("a year");
    expect(lines?.join(" ")).not.toContain("Unpriced Ltd");
    expect(lines?.[2]).toContain(formatZar(300));
    expect(lines?.[2]).toContain("Only a catch.");
  });
});

describe("CrossCategoryMock", () => {
  it("renders the juxtaposed lines on blur with the objective trimmed", () => {
    render(<CrossCategoryMock parts={PARTS} />);
    const input = screen.getByLabelText("What do you value most?");
    fireEvent.change(input, { target: { value: "  peace of mind  " } });
    fireEvent.blur(input);
    expect(screen.getByText("peace of mind")).toBeTruthy();
    expect(screen.getByText(CROSS_CATEGORY_UNLIKE_LINE)).toBeTruthy();
    expect(screen.getAllByText(/Alpha Health/).length).toBeGreaterThan(0);
  });

  it("renders the juxtaposed lines on submit", () => {
    render(<CrossCategoryMock parts={PARTS} />);
    const input = screen.getByLabelText("What do you value most?");
    fireEvent.change(input, { target: { value: "hospital cover" } });
    fireEvent.click(screen.getByRole("button", { name: "Show side by side" }));
    expect(screen.getByText("hospital cover")).toBeTruthy();
  });
});

function renderHousehold() {
  return render(
    <QuoteProvider onOpen={() => {}} saved={[]} onSave={() => {}} onUnsave={() => {}}>
      <HouseholdLivePanel
        initial={{
          children: 1,
          adults: 2,
          monthlyBudgetZar: 8000,
          insurance: { product: "car", sumInsuredZar: 200000, ageYears: 40 },
          loan: { principalZar: 50000, termMonths: 24 },
        }}
        turnId="turn-1"
      />
    </QuoteProvider>,
  );
}

describe("HouseholdLivePanel cross-category flag", () => {
  it("mounts the mock fed from result parts only when the flag is on", () => {
    process.env.NEXT_PUBLIC_BET_CROSS_CATEGORY = "1";
    renderHousehold();
    expect(screen.getByLabelText("What do you value most?")).toBeTruthy();
  });

  it("shows no mock when the flag is off", () => {
    renderHousehold();
    expect(screen.queryByLabelText("What do you value most?")).toBeNull();
  });
});
