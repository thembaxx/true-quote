// @vitest-environment jsdom
// The controls behind the fixes: loan terms reach home loan years at intake,
// counts step exactly, and money sliders accept an exact typed amount.
import { useState } from "react";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AssistantReply, specHasIntake } from "@/components/AssistantReply";
import { OfferCardShell } from "@/components/cards/OfferCardShell";
import { DeskMenu } from "@/components/DeskMenu";
import { IntakeCard } from "@/components/intake/IntakeCard";
import { IntakeField } from "@/components/intake/IntakeField";
import { Button } from "@/components/ui/Button";
import { RadioGroup, RadioOption } from "@/components/ui/RadioGroup";
import { Select } from "@/components/ui/Select";
import { IntakeProvider } from "@/components/quote-context";
import { Slider } from "@/components/ui/Slider";
import { usePersistLiveDraft } from "@/components/live/useLiveDraft";
import { Stepper } from "@/components/ui/Stepper";
import { formatZar } from "@/lib/engine/money";
import type { IntakeAnswers, IntakeValue } from "@/lib/intake";
import { DEFAULT_PROFILE } from "@/lib/profile";
import type { UIMessage } from "ai";
import fixture from "../fixtures/medical-transcript.json";
import { COMPOSER_DRAFT_KEY, IntentBar } from "@/components/IntentBar";
import { Tooltip } from "@/components/ui/Tooltip";

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  window.localStorage.clear();
});

describe("pending buttons and row targets", () => {
  it("keeps focus and ignores repeated presses while a button is loading", () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <Button loading onClick={onClick}>
        Save changes
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Save changes" }) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(button.getAttribute("aria-busy")).toBe("true");
    button.focus();
    expect(document.activeElement).toBe(button);
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();

    rerender(<Button onClick={onClick}>Save changes</Button>);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("lets the whole radio row choose the option", () => {
    const onValueChange = vi.fn();
    render(
      <RadioGroup value="" onValueChange={onValueChange} label="Cover">
        <RadioOption value="yes" label="Yes" description="Including dependants" />
      </RadioGroup>,
    );
    fireEvent.click(screen.getByText("Including dependants"));
    expect(onValueChange).toHaveBeenCalledWith("yes");
  });
});

/** jsdom has no matchMedia; the composer compact query needs one to render. */
function stubMatchMedia(matches = false) {
  (window as unknown as { matchMedia: unknown }).matchMedia = vi.fn(() => ({
    matches,
    media: "",
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }));
}

describe("loan term intake", () => {
  it("offers home loan years beyond the personal loan ceiling", () => {
    const onChange = vi.fn();
    render(<IntakeField id="loanTerm" value={undefined} answers={{}} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "20 yr" }));
    expect(onChange).toHaveBeenLastCalledWith(240);
    fireEvent.click(screen.getByRole("button", { name: "30 yr" }));
    expect(onChange).toHaveBeenLastCalledWith(360);
    // Whole-year terms carry one unit across the row: 12 months is "1 yr",
    // never "12 mo" beside "5 yr".
    fireEvent.click(screen.getByRole("button", { name: "1 yr" }));
    expect(onChange).toHaveBeenLastCalledWith(12);
  });
});

describe("date of birth intake", () => {
  /** A controlled harness: the field's value has to come back as a prop. */
  function DateHarness({ onChange }: { onChange?: (value: string | undefined) => void }) {
    const [value, setValue] = useState<string | undefined>();
    return (
      <IntakeField
        id="dateOfBirth"
        value={value}
        answers={{}}
        onChange={(next) => {
          setValue(typeof next === "string" ? next : undefined);
          onChange?.(typeof next === "string" ? next : undefined);
        }}
      />
    );
  }

  it("masks a typed date and calculates the age beside it", () => {
    const onChange = vi.fn();
    render(<DateHarness onChange={onChange} />);
    const input = screen.getByLabelText("Date of birth") as HTMLInputElement;

    fireEvent.change(input, { target: { value: "12051990" } });
    expect(input.value).toBe("12/05/1990");
    expect(onChange).toHaveBeenLastCalledWith("1990-05-12");

    const age = new Date().getFullYear() - 1990;
    expect(screen.getByText(`Age ${age}, born 12 May 1990`)).toBeTruthy();
  });

  it("shows the priced age limits and an example before anything is typed", () => {
    render(<DateHarness />);
    const input = screen.getByLabelText("Date of birth") as HTMLInputElement;
    expect(screen.getByText("Ages 18 to 100")).toBeTruthy();
    expect(input.placeholder).toBe("e.g. 12/05/1990");
    expect(input.getAttribute("autocomplete")).toBe("bday");
  });

  it("reorders a pasted ISO date instead of scrambling it day-first", () => {
    const onChange = vi.fn();
    render(<DateHarness onChange={onChange} />);
    const input = screen.getByLabelText("Date of birth") as HTMLInputElement;

    fireEvent.change(input, { target: { value: "1990-05-12" } });
    expect(input.value).toBe("12/05/1990");
    expect(onChange).toHaveBeenLastCalledWith("1990-05-12");
  });

  it("warns, before Continue, when a typed date is too young", () => {
    render(<DateHarness />);
    const input = screen.getByLabelText("Date of birth") as HTMLInputElement;
    const year = new Date().getFullYear() - 10;
    fireEvent.change(input, { target: { value: `0101${year}` } });
    expect(screen.getByText(/You must be 18 or older/)).toBeTruthy();
  });

  it("picks a birth date from the calendar, year first", () => {
    const onChange = vi.fn();
    render(<DateHarness onChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: "Open calendar to choose date of birth" }));

    const birthYear = new Date().getFullYear() - 35;
    fireEvent.click(screen.getByRole("button", { name: String(birthYear) }));
    fireEvent.click(screen.getByRole("button", { name: "Jan" }));
    fireEvent.click(screen.getByRole("button", { name: `1 January ${birthYear}` }));

    expect(onChange).toHaveBeenLastCalledWith(`${birthYear}-01-01`);
  });

  it("keeps dates under 18 out of the year grid", () => {
    render(<DateHarness />);
    fireEvent.click(screen.getByRole("button", { name: "Open calendar to choose date of birth" }));

    const tooYoung = new Date().getFullYear() - 17;
    // Walk the 12-year windows until the boundary year is on screen.
    for (
      let step = 0;
      step < 12 && !screen.queryByRole("button", { name: String(tooYoung) });
      step += 1
    ) {
      fireEvent.click(screen.getByRole("button", { name: "Next 12 years" }));
    }

    expect(screen.getByRole("button", { name: String(tooYoung) })).toHaveProperty("disabled", true);
    expect(screen.getByRole("button", { name: String(tooYoung - 1) })).toHaveProperty(
      "disabled",
      false,
    );
  });
});

describe("IntakeCard with stated counts", () => {
  it("asks only for the child ages and keeps the stated count as context", () => {
    // jsdom has no layout scrolling; the card reveals each step by scrolling.
    Element.prototype.scrollIntoView = vi.fn();
    const onSubmit = vi.fn();
    render(
      <IntakeProvider
        chatId={null}
        onSubmit={onSubmit}
        profile={DEFAULT_PROFILE}
        stated={{ adults: 2, children: 2, province: "Gauteng" }}
      >
        <IntakeCard
          title="Medical aid for your household"
          fields={["childAges"]}
          submitLabel="Compare plans"
        />
      </IntakeProvider>,
    );

    // The stated counts are context, never questions again.
    expect(screen.queryByText("How many adults are on the policy?")).toBeNull();
    expect(screen.queryByText("How many children are on your cover?")).toBeNull();

    // Both age inputs render from the stated count of two.
    fireEvent.change(screen.getByLabelText("Child 1 age"), { target: { value: "7" } });
    // Typing the first age must not drop the count (and with it this input).
    fireEvent.change(screen.getByLabelText("Child 2 age"), { target: { value: "9" } });

    fireEvent.click(screen.getByRole("button", { name: "Review" }));
    // Stated counts ride along visibly as already-given context, not steps.
    expect(screen.getByText("Already given")).toBeTruthy();
    expect(screen.getByText("2 adults")).toBeTruthy();
    expect(screen.getByText("2 children")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Show prices" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ childAges: [7, 9], children: 2, adults: 2 }),
    );
  });

  it("offers review instead of a dead end when the stated count hides the only step", () => {
    Element.prototype.scrollIntoView = vi.fn();
    const onSubmit = vi.fn();
    render(
      <IntakeProvider
        chatId={null}
        onSubmit={onSubmit}
        profile={DEFAULT_PROFILE}
        stated={{ adults: 2, children: 0 }}
      >
        <IntakeCard
          title="Medical aid for your household"
          fields={["childAges"]}
          submitLabel="Compare plans"
        />
      </IntakeProvider>,
    );

    expect(screen.getByText("No extra details needed")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Review" }));
    fireEvent.click(screen.getByRole("button", { name: "Show prices" }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ children: 0, adults: 2 }));
  });
});

describe("intake spec detection and deck skeleton", () => {
  it("keeps the first paragraph in place as a reply streams and then settles", () => {
    stubMatchMedia();
    const reply = (text: string, streaming: boolean) => (
      <AssistantReply
        message={{
          id: "turn-stream",
          role: "assistant",
          parts: [{ type: "text", text }],
        }}
        streaming={streaming}
        profile={DEFAULT_PROFILE}
      />
    );
    const first = "Check your excess.";
    const expanded = first + "\n\nCheck the policy terms.";
    const { rerender } = render(reply(first, true));
    const paragraph = screen.getByText(first);
    expect(screen.getByText("Writing your reply")).toBeTruthy();
    rerender(reply(expanded, true));
    expect(screen.getByText(first)).toBe(paragraph);
    rerender(reply(expanded, false));
    expect(screen.getByText(first)).toBe(paragraph);
    expect(screen.queryByText("Writing your reply")).toBeNull();
    expect(screen.getByText("Check the policy terms.")).toBeTruthy();
  });

  it("finds an intake card in a built spec and nothing else", () => {
    expect(specHasIntake(null)).toBe(false);
    expect(specHasIntake({ elements: {} })).toBe(false);
    expect(specHasIntake({ elements: { card: { type: "MedicalAidCard" } } })).toBe(false);
    expect(specHasIntake({ elements: { card: { type: "IntakeCard" } } })).toBe(true);
  });

  it("shows the card skeleton while tools run before any spec streams in", () => {
    stubMatchMedia();
    render(
      <AssistantReply
        message={{
          id: "turn-tools",
          role: "assistant",
          parts: [
            {
              type: "tool-searchMedicalPlans",
              toolCallId: "call-1",
              state: "input-streaming",
              input: {},
            },
          ],
        }}
        streaming
        profile={DEFAULT_PROFILE}
      />,
    );
    expect(screen.getByRole("status", { name: "Loading comparison" })).toBeTruthy();
    expect(screen.getByText("Checking the rate tables")).toBeTruthy();
  });

  it("withholds a complete priced deck while its reply is still streaming", () => {
    stubMatchMedia();
    const message = fixture.messages[1] as unknown as UIMessage;
    const { container } = render(
      <AssistantReply message={message} streaming profile={DEFAULT_PROFILE} />,
    );

    expect(container.textContent).not.toContain("BonStart Plus");
    expect(container.textContent).not.toMatch(/6\s201/);
    expect(screen.queryByRole("button", { name: /shortlist|choose this plan/i })).toBeNull();
    expect(screen.queryByText(/figures matched|All figures matched/)).toBeNull();
    expect(screen.getByRole("status", { name: "Loading comparison" })).toBeTruthy();
  });

  it("gives a settled empty turn a retry affordance", () => {
    stubMatchMedia();
    const onRetry = vi.fn();
    render(
      <AssistantReply
        message={{
          id: "turn-empty",
          role: "assistant",
          parts: [{ type: "text", text: "" }],
        }}
        streaming={false}
        profile={DEFAULT_PROFILE}
        onRetry={onRetry}
      />,
    );
    const button = screen.getByRole("button", { name: /Generate answer again/ });
    fireEvent.click(button);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("shows no retry affordance for a settled turn that answered", () => {
    stubMatchMedia();
    render(
      <AssistantReply
        message={{
          id: "turn-answered",
          role: "assistant",
          parts: [{ type: "text", text: "Medical aid is community rated" }],
        }}
        streaming={false}
        profile={DEFAULT_PROFILE}
        onRetry={() => {}}
      />,
    );
    expect(screen.queryByRole("button", { name: /Generate answer again/ })).toBeNull();
  });

  it("promises no card skeleton on a prose-only streaming turn", () => {
    stubMatchMedia();
    render(
      <AssistantReply
        message={{
          id: "turn-prose",
          role: "assistant",
          parts: [{ type: "text", text: "Medical aid is community rated" }],
        }}
        streaming
        profile={DEFAULT_PROFILE}
      />,
    );
    expect(screen.queryByRole("status", { name: "Loading comparison" })).toBeNull();
  });
});

describe("offer card phone compaction", () => {
  it("puts the cover-bars widget in the phone-hidden group with the other cover shares", () => {
    const { container } = render(
      <OfferCardShell
        card={{
          productId: "bonitas-bonstart-plus",
          category: "medical",
          provider: "Bonitas",
          name: "BonStart Plus",
          monthlyZar: 3200,
          finePrintCatch: "Network GP visits are unlimited after authorisation.",
          gpCoverPct: 89,
          specialistCoverPct: 82,
          admissionCoverPct: 100,
        }}
        heroCaption="per month"
        basis="Members and dependants"
      />,
    );
    // The bars (five rows on a full medical row) ride in [data-card-more],
    // which the phone deck CSS hides; every share still reaches the detail
    // sheet as a row. The catch and hero figure lead the card at all widths.
    const hiddenGroups = [...container.querySelectorAll("[data-card-more]")];
    expect(hiddenGroups.some((el) => el.textContent?.includes("Lowest cover"))).toBe(true);
    // Provenance left the phone-hidden group: the source/date line is its
    // own named part, so it stays on the phone card next to the figure.
    const provenance = screen.getByText(/Rate card|Indicative rates/);
    expect(provenance.closest("[data-card-more]")).toBeNull();
    expect(provenance.closest("[data-card-provenance]")).toBeTruthy();
    expect(screen.getByText(/Network GP visits/)).toBeTruthy();
    expect(screen.getByText("R3 200")).toBeTruthy();
  });
});

describe("Stepper", () => {
  it("steps by one and disables at the bounds", () => {
    const onChange = vi.fn();
    render(
      <Stepper
        label="Children"
        value={0}
        min={0}
        max={2}
        onChange={onChange}
        format={(v) => `${v}`}
      />,
    );
    expect(screen.getByRole("button", { name: "Decrease children" })).toHaveProperty(
      "disabled",
      true,
    );
    fireEvent.click(screen.getByRole("button", { name: "Increase children" }));
    expect(onChange).toHaveBeenLastCalledWith(1);
  });

  it("types an exact count and clamps it to the maximum", () => {
    const onChange = vi.fn();
    render(<Stepper label="GP visits a year" value={4} min={0} max={24} onChange={onChange} />);
    const input = screen.getByLabelText("GP visits a year") as HTMLInputElement;
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "18" } });
    expect(onChange).toHaveBeenLastCalledWith(18);
    fireEvent.change(input, { target: { value: "99" } });
    expect(onChange).toHaveBeenLastCalledWith(24);
  });

  it("explains invalid amounts without turning negatives or decimals into different prices", () => {
    const onChange = vi.fn();
    render(<Stepper label="Purchase price" value={400} min={1} max={8000} onChange={onChange} />);
    const input = screen.getByLabelText("Purchase price");
    for (const value of ["-40", "12.50", "0"]) {
      fireEvent.change(input, { target: { value } });
      expect(input.getAttribute("aria-invalid")).toBe("true");
      expect(
        document.getElementById(input.getAttribute("aria-describedby")!)?.textContent,
      ).toContain("400");
    }
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "R1 200" } });
    expect(onChange).toHaveBeenCalledWith(1200);
    expect(input.hasAttribute("aria-invalid")).toBe(false);
  });

  it("holds a below-minimum draft while typing and reverts it on blur", () => {
    const onChange = vi.fn();
    render(<Stepper label="Adults" value={2} min={1} max={6} onChange={onChange} />);
    const input = screen.getByLabelText("Adults") as HTMLInputElement;
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "0" } });
    expect(onChange).not.toHaveBeenCalled();
    expect(input.value).toBe("0");
    fireEvent.blur(input);
    expect(input.value).toBe("2");
  });
});

describe("Tooltip", () => {
  it("shows on focus, wires itself as the description, and hides on blur", () => {
    render(
      <Tooltip label="Adjust details — recomputes on this device">
        <button type="button">Adjust</button>
      </Tooltip>,
    );
    const button = screen.getByRole("button", { name: "Adjust" });
    expect(screen.queryByRole("tooltip")).toBeNull();

    fireEvent.focus(button);
    const tooltip = screen.getByRole("tooltip");
    expect(tooltip.textContent).toContain("recomputes on this device");
    expect(button.getAttribute("aria-describedby")).toBe(tooltip.id);

    fireEvent.blur(button);
    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});

describe("IntentBar composer draft", () => {
  it("restores the tab's unsent draft, keeps it saved, and clears it on send", () => {
    stubMatchMedia();
    window.sessionStorage.setItem(COMPOSER_DRAFT_KEY, "Compare car cover for R300 000");
    const onSubmit = vi.fn();
    render(<IntentBar busy={false} streaming={false} onSubmit={onSubmit} onStop={() => {}} />);
    const field = screen.getByLabelText("What are you comparing?") as HTMLTextAreaElement;
    expect(field.value).toBe("Compare car cover for R300 000");

    fireEvent.change(field, { target: { value: "Compare car cover for R350 000" } });
    expect(window.sessionStorage.getItem(COMPOSER_DRAFT_KEY)).toBe(
      "Compare car cover for R350 000",
    );

    fireEvent.click(screen.getByRole("button", { name: "Send and compare" }));
    expect(onSubmit).toHaveBeenCalledWith("Compare car cover for R350 000");
    expect(window.sessionStorage.getItem(COMPOSER_DRAFT_KEY)).toBeNull();
  });
});

describe("Slider numeric entry", () => {
  it("commits a typed amount and clamps it to the range", () => {
    const onChange = vi.fn();
    render(
      <Slider
        label="Loan amount"
        value={50000}
        min={1000}
        max={500000}
        onChange={onChange}
        numeric
      />,
    );
    const input = screen.getByLabelText("Loan amount amount");
    fireEvent.change(input, { target: { value: "75000" } });
    expect(onChange).toHaveBeenLastCalledWith(75000);
    fireEvent.change(input, { target: { value: "9999999" } });
    expect(onChange).toHaveBeenLastCalledWith(500000);
  });

  it("can be cleared and typed through below-minimum intermediates", () => {
    const onChange = vi.fn();
    render(
      <Slider
        label="Loan amount"
        value={50000}
        min={1000}
        max={500000}
        onChange={onChange}
        numeric
      />,
    );
    const input = screen.getByLabelText("Loan amount amount") as HTMLInputElement;
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "" } });
    expect(input.value).toBe("");
    // "2" on the way to 20000 is below the minimum: held as a draft, not clamped over
    // the caret, and nothing commits until the figure is in range.
    fireEvent.change(input, { target: { value: "2" } });
    expect(onChange).not.toHaveBeenCalled();
    expect(input.value).toBe("2");
    fireEvent.change(input, { target: { value: "20000" } });
    expect(onChange).toHaveBeenLastCalledWith(20000);
    // Blur drops the draft back to the committed value.
    fireEvent.blur(input);
    expect(input.value).toBe("50000");
  });

  it("accepts an exact term between slider steps, unit named and no R prefix", () => {
    const onChange = vi.fn();
    render(
      <Slider
        label="Term"
        value={24}
        min={6}
        max={72}
        step={6}
        onChange={onChange}
        format={(v) => `${v} months`}
        numeric={{ suffix: "months" }}
      />,
    );
    expect(screen.getByText("months")).toBeTruthy();
    expect(screen.queryByText("R")).toBeNull();
    const input = screen.getByLabelText("Term in months") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "18" } });
    expect(onChange).toHaveBeenLastCalledWith(18);
  });

  it("accepts an exact age beside the slider, labelled in years", () => {
    const onChange = vi.fn();
    render(
      <Slider
        label="Policyholder age"
        value={35}
        min={18}
        max={80}
        onChange={onChange}
        format={(v) => `${v} yrs`}
        numeric={{ suffix: "yrs" }}
      />,
    );
    const input = screen.getByLabelText("Policyholder age in yrs") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "43" } });
    expect(onChange).toHaveBeenLastCalledWith(43);
    // The range keeps its own label from the visible caption.
    expect(screen.getByLabelText("Policyholder age")).toBeTruthy();
  });

  it("names the range to the typed entry and shows the minimum as its placeholder", () => {
    render(
      <Slider
        label="Loan amount"
        value={50000}
        min={1000}
        max={500000}
        onChange={() => {}}
        format={formatZar}
        numeric
      />,
    );
    const input = screen.getByLabelText("Loan amount amount") as HTMLInputElement;
    expect(input.placeholder).toBe("1000");
    const describedId = input.getAttribute("aria-describedby");
    expect(describedId).toBeTruthy();
    expect(document.getElementById(describedId ?? "")?.textContent).toContain(formatZar(500000));
  });

  it("shows the range ends so the ceiling is never silent", () => {
    render(
      <Slider
        label="Term"
        value={24}
        min={6}
        max={72}
        onChange={() => {}}
        format={(v) => `${v} months`}
      />,
    );
    expect(screen.getByText("6 months")).toBeTruthy();
    expect(screen.getByText("72 months")).toBeTruthy();
  });
});

describe("live draft persistence during a scrub", () => {
  it("trails writes while values move fast and flushes the last on unmount", () => {
    vi.useFakeTimers();
    try {
      const { rerender, unmount } = renderHook(
        ({ v }: { v: number }) => usePersistLiveDraft("truequote.whatif.t.credit", { v }),
        { initialProps: { v: 1 } },
      );
      // Nothing is written synchronously on the tick that moved the value.
      expect(window.sessionStorage.getItem("truequote.whatif.t.credit")).toBeNull();
      act(() => vi.advanceTimersByTime(300));
      expect(window.sessionStorage.getItem("truequote.whatif.t.credit")).toBe('{"v":1}');
      rerender({ v: 2 });
      rerender({ v: 3 });
      act(() => vi.advanceTimersByTime(100));
      expect(window.sessionStorage.getItem("truequote.whatif.t.credit")).toBe('{"v":1}');
      unmount();
      expect(window.sessionStorage.getItem("truequote.whatif.t.credit")).toBe('{"v":3}');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("DeskMenu details", () => {
  it("keeps Close available outside the settings scroller", () => {
    stubMatchMedia();
    const onClose = vi.fn();
    render(
      <DeskMenu open onClose={onClose} profile={DEFAULT_PROFILE} onProfileChange={() => {}} />,
    );
    const done = screen.getByRole("button", { name: "Close" });
    expect(document.querySelector("[data-sheet-scroll]")?.contains(done)).toBe(false);
    fireEvent.click(done);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("clearing a saved detail stays cleared when the form is saved", () => {
    stubMatchMedia();
    const onProfileChange = vi.fn();
    render(
      <DeskMenu
        open
        onClose={() => {}}
        profile={{ ...DEFAULT_PROFILE, monthlyIncomeZar: 45000, chronicMonthlyZar: 1200 }}
        onProfileChange={onProfileChange}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /edit your details/i }));
    const income = screen.getByLabelText("Monthly income") as HTMLInputElement;
    expect(income.value).toBe("45000");
    fireEvent.change(income, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Save details" }));
    expect(onProfileChange).toHaveBeenCalledTimes(1);
    const saved = onProfileChange.mock.calls[0][0];
    // The cleared income must not be resurrected from the previous profile...
    expect(saved.monthlyIncomeZar).toBe(0);
    // ...while untouched details ride along from the form state.
    expect(saved.chronicMonthlyZar).toBe(1200);
  });
});

describe("exact entry and limits on intake fields", () => {
  /** A controlled harness for one field, so typed values come back as props. */
  function Harness({
    id,
    initial,
    answers,
    onChange,
  }: {
    id: Parameters<typeof IntakeField>[0]["id"];
    initial?: IntakeValue;
    answers?: IntakeAnswers;
    onChange?: (value: IntakeValue) => void;
  }) {
    const [value, setValue] = useState<IntakeValue>(initial);
    return (
      <IntakeField
        id={id}
        value={value}
        answers={answers ?? {}}
        onChange={(next) => {
          setValue(next);
          onChange?.(next);
        }}
      />
    );
  }

  it("accepts a pasted rand value and keeps incomplete decimals out of the amount", () => {
    const onChange = vi.fn();
    render(<Harness id="monthlyIncome" onChange={onChange} />);
    const input = screen.getByLabelText("Monthly income") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "R 12 345,67" } });
    expect(onChange).toHaveBeenLastCalledWith(12345.67);
    fireEvent.blur(input);
    expect(input.value.replace(/\s/g, "")).toBe("12345.67");
    fireEvent.change(input, { target: { value: "12," } });
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.value).toBe("12,");
  });
  it("keeps canonical months when units change and refuses to round a partial year", () => {
    const onChange = vi.fn();
    render(<Harness id="loanTerm" initial={240} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Years" }));
    expect((screen.getByLabelText("Loan term in years") as HTMLInputElement).value).toBe("20");
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Months" }));
    fireEvent.change(screen.getByLabelText("Loan term in months"), { target: { value: "19" } });
    expect((screen.getByRole("button", { name: "Years" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect(onChange).toHaveBeenLastCalledWith(19);
  });
  it("keeps the money limit visible and warns when a figure goes past it", () => {
    render(<Harness id="monthlyIncome" />);
    // en-ZA grouping spaces vary by ICU build; compare with them folded away.
    const findLimit = () =>
      screen.getByText(
        (content) =>
          content
            .replace(/[^\S ]+/g, " ")
            .replace(/\s+/g, " ")
            .trim() === "Up to R1 000 000",
      );
    expect(findLimit()).toBeTruthy();

    const input = screen.getByLabelText("Monthly income") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "2000000" } });

    // The limit line turns into the warning before Continue is ever pressed,
    // and the formatted figure is not offered for an out-of-range amount.
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(findLimit().className).toContain("text-warn");
    expect(screen.queryByText(formatZar(2_000_000))).toBeNull();
  });

  it("accepts an exact loan term the +/- steps cannot land on", () => {
    const onChange = vi.fn();
    render(<Harness id="loanTerm" initial={240} onChange={onChange} />);
    const input = screen.getByLabelText("Loan term in months") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "18" } });
    expect(onChange).toHaveBeenLastCalledWith(18);
    expect(input.value).toBe("18");
  });

  it("steps child ages and moves to the next child after a two-digit age", () => {
    render(<Harness id="childAges" answers={{ children: 2 }} />);
    const first = screen.getByLabelText("Child 1 age") as HTMLInputElement;
    fireEvent.change(first, { target: { value: "12" } });
    expect(document.activeElement).toBe(screen.getByLabelText("Child 2 age"));

    fireEvent.click(screen.getByRole("button", { name: "Increase child 2 age" }));
    expect((screen.getByLabelText("Child 2 age") as HTMLInputElement).value).toBe("1");

    // An age past the priced range warns beside the list, before Continue.
    fireEvent.change(first, { target: { value: "45" } });
    expect(screen.getByText("Child ages run 0 to 30 years.")).toBeTruthy();
  });

  it("asks self-employed as yes or no with nothing pre-selected", () => {
    const onChange = vi.fn();
    render(<Harness id="selfEmployed" onChange={onChange} />);
    const yes = screen.getByRole("radio", { name: "Yes" });
    const no = screen.getByRole("radio", { name: "No" });
    // Unanswered is displayed as unanswered, never as a default "No".
    expect(yes.getAttribute("aria-checked")).toBe("false");
    expect(no.getAttribute("aria-checked")).toBe("false");

    fireEvent.click(no);
    expect(onChange).toHaveBeenLastCalledWith(false);
    expect(screen.getByRole("radio", { name: "No" }).getAttribute("aria-checked")).toBe("true");
  });

  it("jumps to the next option by first letter in the select list", () => {
    render(
      <Select
        label="Province"
        options={["Eastern Cape", "Gauteng", "KwaZulu-Natal", "Limpopo"]}
        value={undefined}
        onChange={() => {}}
        placeholder="Choose your province"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Province" }));
    const focused = document.activeElement as HTMLElement;
    fireEvent.keyDown(focused, { key: "k" });
    expect(document.activeElement?.textContent).toContain("KwaZulu-Natal");
  });
});
