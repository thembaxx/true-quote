// @vitest-environment jsdom
// The audit feed is one persistent surface: it streams expanded, settles to a
// folded ledger under the same header, and the toggle that folds it never
// unmounts — the smooth-height collapse replaces the old section/pill swap
// that jumped the layout and dropped keyboard focus.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { UIMessage } from "ai";
import { afterEach, describe, expect, it } from "vitest";
import { UnderwritingAuditFeed } from "@/components/UnderwritingAuditFeed";

afterEach(() => {
  cleanup();
});

function messageWith(state: "output-available" | "output-error" | "input-available"): UIMessage {
  return {
    id: "turn-1",
    role: "assistant",
    parts: [
      {
        type: "tool-searchMedicalPlans",
        toolCallId: "call-1",
        state,
        input: { adults: 2, children: 1 },
        ...(state === "input-available" ? {} : { output: { ok: true } }),
      },
    ],
  } as UIMessage;
}

describe("UnderwritingAuditFeed settle", () => {
  it("settles folded under its header and expands from the same toggle", () => {
    render(<UnderwritingAuditFeed message={messageWith("output-available")} streaming={false} />);
    const toggle = screen.getByRole("button", { name: "Expand source detail" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    const bodyId = toggle.getAttribute("aria-controls");
    const body = document.getElementById(bodyId ?? "");
    expect(body?.getAttribute("aria-hidden")).toBe("true");
    expect(body?.hasAttribute("inert")).toBe(true);

    fireEvent.click(toggle);
    expect(
      screen.getByRole("button", { name: "Collapse source detail" }).getAttribute("aria-expanded"),
    ).toBe("true");
    expect(body?.getAttribute("aria-hidden")).not.toBe("true");
    expect(screen.getByText("Medical scheme check")).toBeTruthy();
  });

  it("stays expanded with its failure note and offers no toggle", () => {
    render(<UnderwritingAuditFeed message={messageWith("output-error")} streaming={false} />);
    expect(screen.queryByRole("button", { name: /source detail/i })).toBeNull();
    expect(screen.getByText("Read did not finish")).toBeTruthy();
    expect(
      screen.getByText("This check did not finish. Nothing from it is shown as a quote."),
    ).toBeTruthy();
  });

  it("counts only calls still in flight in the header subtext", () => {
    const message = {
      id: "turn-2",
      role: "assistant",
      parts: [
        {
          type: "tool-searchMedicalPlans",
          toolCallId: "call-done",
          state: "output-available",
          input: { adults: 2, children: 1 },
          output: { ok: true },
        },
        {
          type: "tool-planMedicalYear",
          toolCallId: "call-running",
          state: "input-available",
          input: { adults: 2, children: 1 },
        },
      ],
    } as UIMessage;
    render(<UnderwritingAuditFeed message={message} streaming />);
    expect(screen.getByText("1 call open")).toBeTruthy();
    expect(screen.queryByText("2 calls open")).toBeNull();
  });

  it("reports the done/total split when a read fails partway", () => {
    const message = {
      id: "turn-3",
      role: "assistant",
      parts: [
        {
          type: "tool-searchMedicalPlans",
          toolCallId: "call-done",
          state: "output-available",
          input: { adults: 2, children: 1 },
          output: { ok: true },
        },
        {
          type: "tool-planMedicalYear",
          toolCallId: "call-failed",
          state: "output-error",
          input: { adults: 2, children: 1 },
          output: { ok: false },
        },
      ],
    } as UIMessage;
    render(<UnderwritingAuditFeed message={message} streaming={false} />);
    expect(screen.getByText("Read did not finish")).toBeTruthy();
    expect(screen.getByText("1 of 2 calls read")).toBeTruthy();
  });

  it("shows no toggle while the read is still running", () => {
    render(<UnderwritingAuditFeed message={messageWith("input-available")} streaming />);
    expect(screen.queryByRole("button", { name: /source detail/i })).toBeNull();
    // Header title plus the sr-only live summary carry the same words.
    expect(screen.getAllByText("Matching figures to their sources").length).toBeGreaterThan(0);
    expect(screen.getByText("Medical scheme check")).toBeTruthy();
  });
});
