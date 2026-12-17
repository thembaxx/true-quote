// @vitest-environment jsdom
// The feedforward preview in the composer's draft row: a deterministic draft
// shows "Will price" with the product and the figures the draft carried, and
// a chip press opens the editor for that exact field. Ambiguous drafts show
// no preview at all.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DraftControls } from "@/components/DraftControls";

afterEach(cleanup);

const noop = () => {};

describe("DraftControls feedforward preview", () => {
  it("previews the deterministic run a draft will trigger", () => {
    render(
      <DraftControls
        text="Personal loan of R150 000 over 60 months"
        followUp={false}
        fill={noop}
      />,
    );
    const preview = screen.getByRole("status", { name: "What this draft will price" });
    expect(preview.textContent).toContain("Will price");
    expect(preview.textContent).toContain("Personal loan");
    const nbsp = "\u00a0";
    expect(preview.textContent).toContain(`R150${nbsp}000`);
    expect(preview.textContent).toContain("60-month term");
  });

  it("shows no preview for text the model must answer", () => {
    const { container } = render(
      <DraftControls text="help me with insurance" followUp={false} fill={noop} />,
    );
    expect(screen.queryByRole("status", { name: "What this draft will price" })).toBeNull();
    expect(container.innerHTML).toBe("");
  });

  it("opens the field editor when a chip is pressed", () => {
    render(
      <DraftControls
        text="Personal loan of R150 000 over 60 months"
        followUp={false}
        fill={noop}
      />,
    );
    const preview = screen.getByRole("status", { name: "What this draft will price" });
    const termChip = Array.from(preview.querySelectorAll("button")).find((button) =>
      (button.textContent ?? "").includes("60-month term"),
    );
    expect(termChip).toBeDefined();
    fireEvent.click(termChip!);
    // The term editor opens with the draft's own value pre-filled.
    const editor = screen.getByLabelText(/Term/);
    expect((editor as HTMLInputElement).value).toBe("60");
  });
});
