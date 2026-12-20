// The editable scenario state. The immutable baseline stays separate from the
// draft, a reset restores the recorded assumption, an older completion can
// never clear a newer edit, and a restored draft is revalidated before it is
// trusted. State is keyed by turn, scope and the ordered product IDs.
import { describe, expect, it } from "vitest";
import {
  completeScenario,
  createScenarioState,
  editScenario,
  gpScenarioKey,
  resetScenario,
  restoreScenario,
  submitScenario,
  validVisits,
  type ScenarioBaseline,
} from "@/lib/scenario-state";

const baseline: ScenarioBaseline = {
  turnId: "turn-1",
  ids: ["plan-a", "plan-b"],
  scope: "premium_plus_gp",
  inputs: { gpVisitsPerYear: 4 },
};

describe("scenario state machine", () => {
  it.each([-1, 0.5, Number.MAX_SAFE_INTEGER + 1])("rejects stored revision %s", (revision) => {
    const stored = { ...createScenarioState(baseline), revision };
    expect(restoreScenario(stored, baseline, baseline.ids)).toBeNull();
  });

  it("rejects unknown stored statuses", () => {
    const stored = { ...createScenarioState(baseline), status: "unknown" };
    expect(restoreScenario(stored, baseline, baseline.ids)).toBeNull();
  });

  it("starts the draft equal to the recorded baseline", () => {
    const state = createScenarioState(baseline);
    expect(state.draft).toEqual({ gpVisitsPerYear: 4 });
    expect(state.revision).toBe(0);
    expect(state.status).toBe("pristine");
  });

  it("keeps an explicit zero distinct from a missing input", () => {
    const zero: ScenarioBaseline = { ...baseline, inputs: { gpVisitsPerYear: 0 } };
    const state = createScenarioState(zero);
    expect(state.draft.gpVisitsPerYear).toBe(0);
    expect(resetScenario(state).draft.gpVisitsPerYear).toBe(0);
  });

  it("moves the draft on edit and restores the baseline on reset", () => {
    let state = createScenarioState(baseline);
    state = editScenario(state, { gpVisitsPerYear: 9 });
    expect(state.draft.gpVisitsPerYear).toBe(9);
    expect(state.status).toBe("editing");
    state = resetScenario(state);
    expect(state.draft.gpVisitsPerYear).toBe(4);
    expect(state.status).toBe("pristine");
  });

  it("accepts only a matching completion and keeps newer edits", () => {
    let state = submitScenario(editScenario(createScenarioState(baseline), { gpVisitsPerYear: 9 }));
    const submitted = state.submittedRevision;
    expect(submitted).not.toBeNull();
    // The draft moves ahead while the request runs.
    state = editScenario(state, { gpVisitsPerYear: 12 });
    const mismatch = completeScenario(state, {
      revision: (submitted ?? 0) + 99,
      ids: baseline.ids,
      scope: "premium_plus_gp",
    });
    expect(mismatch.ok).toBe(false);
    const accepted = completeScenario(state, {
      revision: submitted!,
      ids: baseline.ids,
      scope: "premium_plus_gp",
    });
    expect(accepted.ok).toBe(true);
    expect(accepted.state.draft.gpVisitsPerYear).toBe(12);
    expect(accepted.state.status).toBe("editing");
  });

  it("refuses a completion for another scope or another pair", () => {
    const state = submitScenario(createScenarioState(baseline));
    expect(
      completeScenario(state, {
        revision: state.revision,
        ids: ["x", "y"],
        scope: "premium_plus_gp",
      }).ok,
    ).toBe(false);
    expect(
      completeScenario(state, {
        revision: state.revision,
        ids: baseline.ids,
        // A scope the pilot does not price must be refused, even if a caller
        // somehow produces one.
        scope: "annual_care" as unknown as ScenarioBaseline["scope"],
      }).ok,
    ).toBe(false);
  });
});

describe("scenario restore and keys", () => {
  it("keys by turn, scope and the ordered IDs", () => {
    const key = gpScenarioKey("turn-1", ["plan-a", "plan-b"]);
    expect(key).toBe(gpScenarioKey("turn-1", ["plan-a", "plan-b"]));
    expect(key).not.toBe(gpScenarioKey("turn-1", ["plan-b", "plan-a"]));
    expect(key).not.toBe(gpScenarioKey("turn-2", ["plan-a", "plan-b"]));
  });

  it("restores a valid draft and drops a stale one", () => {
    const stored = submitScenario(
      editScenario(createScenarioState(baseline), { gpVisitsPerYear: 9 }),
    );
    const restored = restoreScenario(stored, baseline, ["plan-a", "plan-b", "plan-c"]);
    expect(restored?.draft.gpVisitsPerYear).toBe(9);
    // A submitted draft comes back as editable, never as a live request.
    expect(restored?.status).toBe("editing");
    expect(restored?.submittedRevision).toBeNull();
  });

  it("refuses a restore whose IDs, turn or counts no longer match", () => {
    const stored = editScenario(createScenarioState(baseline), { gpVisitsPerYear: 9 });
    expect(restoreScenario(stored, baseline, ["plan-c", "plan-d"])).toBeNull();
    expect(restoreScenario(stored, { ...baseline, turnId: "other" }, baseline.ids)).toBeNull();
    expect(
      restoreScenario({ ...stored, draft: { gpVisitsPerYear: 25 } }, baseline, baseline.ids),
    ).toBeNull();
    expect(restoreScenario("not a state", baseline, baseline.ids)).toBeNull();
  });

  it("refuses a draft missing a baseline input key but keeps an explicit zero", () => {
    const stored = editScenario(createScenarioState(baseline), { gpVisitsPerYear: 9 });
    // CodeRabbit (minor): a matching identity with an empty draft must not
    // restore as zeros through the caller's `?? 0` fallback.
    expect(restoreScenario({ ...stored, draft: {} }, baseline, baseline.ids)).toBeNull();
    expect(
      restoreScenario({ ...stored, draft: { gpVisitsPerYear: undefined } }, baseline, baseline.ids),
    ).toBeNull();
    // An explicit zero is a valid recorded value and stays valid.
    const zero = restoreScenario(
      { ...stored, draft: { gpVisitsPerYear: 0 } },
      baseline,
      baseline.ids,
    );
    expect(zero?.draft.gpVisitsPerYear).toBe(0);
  });

  it("validates whole visit counts in the engine range", () => {
    expect(validVisits(0)).toBe(true);
    expect(validVisits(24)).toBe(true);
    expect(validVisits(25)).toBe(false);
    expect(validVisits(-1)).toBe(false);
    expect(validVisits(1.5)).toBe(false);
    expect(validVisits("4")).toBe(false);
  });
});
