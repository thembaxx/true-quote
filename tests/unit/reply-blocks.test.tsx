// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { runMicroTool } from "@/lib/micro-tool";
import { formatZar } from "@/lib/engine/money";
import {
  isSafeTurnKey,
  parseReplyBlocks,
  REPLY_BLOCK_LIMITS,
  resolveReplyBlock,
  stripReplyBlocks,
  type ReplyBlockSpec,
} from "@/lib/reply-blocks";
import { readableText, replyTextWithBlocks } from "@/lib/reply-text";
import { TurnStateProvider, useTurnValue } from "@/components/turn-state-context";
import { InlineReplyBlock } from "@/components/InlineReplyBlock";
import { AIResponse, AIResponseContent } from "@/components/easyui/ai-response";

afterEach(() => {
  cleanup();
});

const [PLAN_A, PLAN_B] = MEDICAL_PLANS;

describe("parseReplyBlocks", () => {
  it("interleaves prose and quotedesk/qblock fences in order", () => {
    const md = [
      "Adjust expected visits below.",
      "",
      "```quotedesk",
      JSON.stringify({
        kind: "control",
        key: "gpVisits",
        label: "GP visits",
        min: 0,
        max: 24,
        initial: 4,
      }),
      "```",
      "",
      "Here is how the two plans compare:",
      "",
      "~~~qblock",
      JSON.stringify({
        kind: "gp-readout",
        planA: PLAN_A.id,
        planB: PLAN_B.id,
        key: "gpVisits",
      }),
      "~~~",
      "",
      "Confirm network hospitals before switching.",
    ].join("\n");

    const parts = parseReplyBlocks(md, false);
    expect(parts.map((p) => p.kind)).toEqual([
      "markdown",
      "block",
      "markdown",
      "block",
      "markdown",
    ]);
    expect(parts[1]).toMatchObject({ kind: "block", id: "b0", pending: false });
    expect(parts[3]).toMatchObject({ kind: "block", id: "b1", pending: false });
  });

  it("holds back partial opening fences while streaming to prevent flicker", () => {
    expect(parseReplyBlocks("Checking options.\n```", true)).toEqual([
      { kind: "markdown", text: "Checking options.\n" },
    ]);
    expect(parseReplyBlocks("Checking options.\n```qu", true)).toEqual([
      { kind: "markdown", text: "Checking options.\n" },
    ]);
    expect(parseReplyBlocks("Checking options.\n```quotede", true)).toEqual([
      { kind: "markdown", text: "Checking options.\n" },
    ]);
    expect(parseReplyBlocks("Checking options.\n```qb", true)).toEqual([
      { kind: "markdown", text: "Checking options.\n" },
    ]);
  });

  it("keeps ordinary and longer enclosing fences as plain markdown", () => {
    const md = [
      "````markdown",
      "```quotedesk",
      '{"kind":"control","key":"x","label":"X","min":0,"max":1,"initial":0}',
      "```",
      "````",
    ].join("\n");
    const parts = parseReplyBlocks(md, false);
    expect(parts).toHaveLength(1);
    expect(parts[0]?.kind).toBe("markdown");
  });

  it("enforces block count and character limits", () => {
    const valid = JSON.stringify({
      kind: "control",
      key: "gpVisits",
      label: "Visits",
      min: 0,
      max: 10,
      initial: 2,
    });
    const tooMany = Array.from({ length: REPLY_BLOCK_LIMITS.blocks + 2 }, () =>
      ["```quotedesk", valid, "```"].join("\n"),
    ).join("\n");
    const blocks = parseReplyBlocks(tooMany, false).filter((p) => p.kind === "block");
    expect(blocks[REPLY_BLOCK_LIMITS.blocks]).toMatchObject({
      kind: "block",
      error: "limit",
      code: "",
    });

    const tooLong = ["```quotedesk", "x".repeat(REPLY_BLOCK_LIMITS.characters + 10), "```"].join(
      "\n",
    );
    const longBlock = parseReplyBlocks(tooLong, false).find((p) => p.kind === "block");
    expect(longBlock).toMatchObject({ kind: "block", error: "limit", code: "" });
  });

  it("strips directive fences from readableText while keeping prose", () => {
    const raw = [
      "Start here.",
      '{"op":"add","path":"/root","value":"x"}',
      "```quotedesk",
      JSON.stringify({
        kind: "gp-readout",
        planA: PLAN_A.id,
        planB: PLAN_B.id,
      }),
      "```",
      "End here.",
    ].join("\n");

    expect(readableText(raw)).toBe("Start here.\n\nEnd here.");
    expect(replyTextWithBlocks(raw)).toContain("```quotedesk");
    expect(replyTextWithBlocks(raw)).not.toContain('"op":"add"');
    expect(stripReplyBlocks(raw)).toContain("Start here.");
    expect(stripReplyBlocks(raw)).not.toContain("gp-readout");
  });
});

describe("resolveReplyBlock", () => {
  const validSpec: ReplyBlockSpec = {
    kind: "control",
    key: "gpVisits",
    label: "GP visits",
    min: 0,
    max: 24,
    initial: 4,
  };

  it("keeps the last valid spec when a later update is malformed or incomplete", () => {
    const bad = resolveReplyBlock(
      { kind: "block", id: "b0", code: '{"kind":"eval","js":"alert(1)"}', pending: false },
      validSpec,
    );
    expect(bad.spec).toEqual(validSpec);
    expect(bad.warning).toBeTruthy();

    const incomplete = resolveReplyBlock(
      { kind: "block", id: "b0", code: '{"kind":"control"', pending: false, error: "incomplete" },
      validSpec,
    );
    expect(incomplete.spec).toEqual(validSpec);
    expect(incomplete.warning).toBeTruthy();
  });

  it("rejects prototype-pollution keys and excessive JSON depth", () => {
    expect(isSafeTurnKey("__proto__")).toBe(false);
    expect(isSafeTurnKey("constructor")).toBe(false);
    expect(isSafeTurnKey("prototype")).toBe(false);
    expect(isSafeTurnKey("gpVisits")).toBe(true);

    const deep = { a: { b: { c: { d: { e: { f: 1 } } } } } };
    const result = resolveReplyBlock(
      { kind: "block", id: "b0", code: JSON.stringify(deep), pending: false },
      null,
    );
    expect(result.spec).toBeNull();
    expect(result.warning).toBeTruthy();
  });
});

describe("TurnStateProvider & interleaved InlineReplyBlock", () => {
  it("shares reactive values across interleaved control and engine-backed readout blocks", () => {
    const md = [
      "First choose your expected GP visits.",
      "```quotedesk",
      JSON.stringify({
        kind: "control",
        key: "gpVisits",
        label: "Expected GP visits",
        min: 0,
        max: 24,
        initial: 4,
        choices: [2, 8],
      }),
      "```",
      "The totals below update from the rate tables.",
      "```quotedesk",
      JSON.stringify({
        kind: "gp-readout",
        planA: PLAN_A.id,
        planB: PLAN_B.id,
        key: "gpVisits",
        label: "Yearly GP preview",
      }),
      "```",
    ].join("\n");

    render(
      <TurnStateProvider turnId="turn-1">
        <AIResponse content={md} status="complete">
          <AIResponseContent renderBlock={(part) => <InlineReplyBlock part={part} />} />
        </AIResponse>
      </TurnStateProvider>,
    );

    const norm = (s: string) => s.replace(/\u00a0/g, " ");
    const four = runMicroTool("gp-compare", { planA: PLAN_A.id, planB: PLAN_B.id, visits: 4 })!;
    expect(screen.getByText(norm(formatZar(four.first)))).toBeTruthy();
    expect(screen.getByText(`${PLAN_A.scheme} ${PLAN_A.plan}`)).toBeTruthy();
    expect(screen.getByText(PLAN_A.finePrintCatch)).toBeTruthy();
    expect(screen.getByText("First choose your expected GP visits.")).toBeTruthy();
    expect(screen.getByText("The totals below update from the rate tables.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "8" }));

    const eight = runMicroTool("gp-compare", { planA: PLAN_A.id, planB: PLAN_B.id, visits: 8 })!;
    expect(screen.getByText(norm(formatZar(eight.first)))).toBeTruthy();
    expect(screen.getByText("8 visits / year")).toBeTruthy();
  });

  it("resets turn state cleanly when turnId changes and keeps fallback UI on invalid continuation", () => {
    function Probe() {
      const [val, setVal] = useTurnValue("gpVisits", 4);
      return (
        <button type="button" onClick={() => setVal((n) => n + 1)}>
          count:{val}
        </button>
      );
    }

    const { rerender } = render(
      <TurnStateProvider turnId="attempt-1">
        <Probe />
      </TurnStateProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "count:4" }));
    expect(screen.getByRole("button", { name: "count:5" })).toBeTruthy();

    rerender(
      <TurnStateProvider turnId="attempt-2">
        <Probe />
      </TurnStateProvider>,
    );
    expect(screen.getByRole("button", { name: "count:4" })).toBeTruthy();

    const validCode = JSON.stringify({
      kind: "control",
      key: "gpVisits",
      label: "Visits",
      min: 0,
      max: 24,
      initial: 6,
    });
    const blockRender = render(
      <TurnStateProvider turnId="attempt-2">
        <InlineReplyBlock
          part={{
            kind: "block",
            id: "b0",
            code: validCode,
            pending: false,
          }}
        />
      </TurnStateProvider>,
    );

    const wrapperBefore = blockRender.container.querySelector('[data-reply-block-id="b0"]');
    expect(wrapperBefore?.getAttribute("data-entrance-delay")).toBe("0");
    expect(screen.getByRole("region", { name: "Visits" })).toBeTruthy();

    // Same-prefix broken continuation keeps the last verified block live.
    blockRender.rerender(
      <TurnStateProvider turnId="attempt-2">
        <InlineReplyBlock
          part={{
            kind: "block",
            id: "b0",
            code: `${validCode.slice(0, -1)}, "extra":`,
            pending: false,
          }}
        />
      </TurnStateProvider>,
    );

    expect(blockRender.container.querySelector('[data-reply-block-id="b0"]')).toBe(wrapperBefore);
    expect(screen.getByRole("region", { name: "Visits" })).toBeTruthy();
    expect(
      screen.getAllByRole("status").some((el) => el.textContent?.includes("last verified view")),
    ).toBe(true);

    // Unrelated invalid replacement fails closed instead of keeping stale controls.
    blockRender.rerender(
      <TurnStateProvider turnId="attempt-2">
        <InlineReplyBlock
          part={{
            kind: "block",
            id: "b0",
            code: '{"kind":"bad-kind"}',
            pending: false,
          }}
        />
      </TurnStateProvider>,
    );

    expect(screen.queryByRole("region", { name: "Visits" })).toBeNull();
    expect(
      screen.getAllByRole("status").some((el) => el.textContent?.includes("did not match allowed")),
    ).toBe(true);
  });
});
