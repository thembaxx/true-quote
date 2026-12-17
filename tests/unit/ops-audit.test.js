// The scheduled ops audit classified on synthetic journals and rate rows:
// stale and due-soon drafts stay blank, journal pairs that cannot both be
// true are breaches, and no turn content ever reaches the report.
// Run with `pnpm check:ops-audit`. No store, no model, no network, no build.
import { describe, it } from "vitest";

import assert from "node:assert/strict";

import {
  MAX_LISTED_TURN_IDS,
  OPS_AUDIT_ISSUE_LABEL,
  OPS_AUDIT_ISSUE_TITLE,
  buildOpsIssue,
  buildOpsReport,
  formatOpsReport,
} from "@/lib/ops-audit";

const NOW = new Date("2026-12-11T00:00:00Z");

const publishedRow = (overrides = {}) => ({
  group: "Bonitas",
  label: "Bonitas BonSave",
  kind: "published",
  status: "current",
  staleFrom: "2027-01-01",
  daysUntilStale: 21,
  sourceUrl: "https://www.bonitas.co.za/example.pdf",
  effectiveFrom: "2026-01-01",
  rateCardVersion: "2026",
  ...overrides,
});

const indicativeRow = (overrides = {}) => ({
  group: "Insurance (indicative dataset)",
  label: "42 plans across 6 insurers",
  kind: "indicative",
  status: "current",
  staleFrom: "2029-01-01",
  daysUntilStale: 752,
  sourceUrl: null,
  effectiveFrom: "2026-12-01",
  rateCardVersion: "Indicative dataset, revalidated Dec 2026",
  ...overrides,
});

/** One turn plus the event runs.ts commits beside it, optionally made to disagree. */
function pair(turnOverrides = {}, eventOverrides = {}) {
  const turn = {
    turnId: "turn_ok",
    at: 1_000,
    ok: true,
    figures: 4,
    traced: 4,
    calls: 2,
    errorCount: 0,
    ...turnOverrides,
  };
  const event = {
    id: `turn:${turn.turnId}`,
    name: "turn_end",
    at: turn.at,
    turnId: turn.turnId,
    turnOk: turn.ok,
    figures: turn.figures,
    traced: turn.traced,
    calls: turn.calls,
    errorCount: turn.errorCount,
    ...eventOverrides,
  };
  return { turn, event };
}

const report = (overrides = {}) =>
  buildOpsReport({ now: NOW, rates: [publishedRow()], turns: [], events: [], ...overrides });

const codes = (r) => r.findings.map((finding) => finding.code);

const CASES = [
  [
    "a clean journal and current rows pass with no findings",
    () => {
      const { turn, event } = pair();
      const r = report({ turns: [turn], events: [event] });
      assert.equal(r.exitCode, 0);
      assert.equal(r.breaches, 0);
      assert.deepEqual(r.findings, []);
      assert.equal(r.journal.turns, 1);
      assert.equal(r.journal.signals.turns, 1);
      assert.equal(r.journal.signals.revertRate, 0);
      assert.match(formatOpsReport(r), /Exit 0/);
    },
  ],
  [
    "a reader figure report is a warning lead, naming no prompt or figure value",
    () => {
      const r = report({
        events: [
          {
            id: "report:turn_1:plan-a:monthlyZar",
            name: "report_figure",
            at: 2_000,
            turnId: "turn_1",
            productId: "plan-a",
            field: "monthlyZar",
            reason: "amount",
          },
        ],
      });
      assert.equal(r.exitCode, 0);
      assert.ok(codes(r).includes("figure_reports_present"));
      const finding = r.findings.find((f) => f.code === "figure_reports_present");
      assert.equal(finding.severity, "warning");
      assert.match(finding.message, /report is a lead, not proof/);
      assert.match(formatOpsReport(r), /figure report/i);
    },
  ],
  [
    "a stale published row breaches and drafts a blank five-field checklist",
    () => {
      const r = report({
        rates: [publishedRow({ status: "stale", daysUntilStale: -10 })],
      });
      assert.equal(r.exitCode, 1);
      assert.ok(codes(r).includes("stale_rate_card"));
      assert.equal(r.rates.drafts.length, 1);
      const draft = r.rates.drafts[0];
      assert.equal(draft.checklist.length, 5);
      assert.ok(draft.checklist.every((item) => item.startsWith("TODO")));
      assert.match(draft.checklist.join("\n"), /sourceUrl/);
      assert.equal(draft.currentSourceUrl, "https://www.bonitas.co.za/example.pdf");
      assert.match(formatOpsReport(r), /Exit 1/);
    },
  ],
  [
    "a due-soon indicative row only warns and drafts a revalidation, inventing no source",
    () => {
      const r = report({
        rates: [indicativeRow({ status: "due-soon", daysUntilStale: 24 })],
      });
      assert.equal(r.exitCode, 0);
      assert.ok(codes(r).includes("due_soon_rate_card"));
      const draft = r.rates.drafts[0];
      assert.equal(draft.kind, "indicative");
      assert.equal(draft.currentSourceUrl, null);
      assert.match(draft.checklist.join("\n"), /who revalidated/);
      assert.ok(!draft.checklist.some((item) => item.includes("sourceUrl")));
    },
  ],
  [
    "current rows get no draft and no finding",
    () => {
      const r = report({ rates: [publishedRow(), indicativeRow()] });
      // An empty journal still reports one info finding; the rates stay silent.
      assert.equal(r.rates.drafts.length, 0);
      assert.ok(!codes(r).some((code) => code.includes("rate_card")));
      assert.equal(r.rates.current, 2);
    },
  ],
  [
    "a lock taken from a failed turn breaches and names the turn",
    () => {
      const bad = pair({ turnId: "turn_bad", ok: false, traced: 3, errorCount: 1 }, {});
      const lock = {
        id: "lock:one",
        name: "lock_quote",
        at: 2_000,
        turnId: "turn_bad",
        turnOk: false,
      };
      const r = report({ turns: [bad.turn], events: [bad.event, lock] });
      assert.equal(r.exitCode, 1);
      const finding = r.findings.find((f) => f.code === "lock_from_unverified_turn");
      assert.ok(finding, "expected a lock breach finding");
      assert.match(finding.message, /turn_bad/);
      assert.equal(r.journal.signals.locksFromUnverifiedTurns, 1);
    },
  ],
  [
    "impossible turn records breach: aborted-passing, error counts and traced figures",
    () => {
      const aborted = pair({ turnId: "t_aborted", aborted: true, errorCount: 1 });
      const failedNoErrors = pair({ turnId: "t_failed", ok: false, errorCount: 0 });
      const passingWithErrors = pair({ turnId: "t_passing", errorCount: 2 });
      const tracedTooMany = pair({ turnId: "t_traced", figures: 2, traced: 3 });
      const r = report({
        turns: [aborted.turn, failedNoErrors.turn, passingWithErrors.turn, tracedTooMany.turn],
        events: [aborted.event, failedNoErrors.event, passingWithErrors.event, tracedTooMany.event],
      });
      assert.equal(r.exitCode, 1);
      for (const code of [
        "aborted_turn_marked_ok",
        "failed_turn_without_errors",
        "passing_turn_with_errors",
        "traced_exceeds_figures",
      ]) {
        assert.ok(codes(r).includes(code), code);
      }
    },
  ],
  [
    "one-sided journal pairs and disagreeing fields breach",
    () => {
      const lone = pair({ turnId: "t_lone" }).turn;
      const ghost = {
        id: "turn:t_ghost",
        name: "turn_end",
        at: 3_000,
        turnId: "t_ghost",
        turnOk: true,
      };
      const mismatch = pair({ turnId: "t_mismatch" }, { figures: 99 });
      const r = report({
        turns: [lone, mismatch.turn],
        events: [ghost, mismatch.event],
      });
      assert.equal(r.exitCode, 1);
      assert.ok(codes(r).includes("turn_without_event"));
      assert.ok(codes(r).includes("event_without_turn"));
      const mismatchFinding = r.findings.find((f) => f.code === "turn_event_mismatch");
      assert.ok(mismatchFinding, "expected a mismatch finding");
      assert.match(mismatchFinding.message, /figures/);
    },
  ],
  [
    "consistent failed and aborted turns warn without breaching, and list ids capped",
    () => {
      const turns = [];
      const events = [];
      for (let i = 0; i < MAX_LISTED_TURN_IDS + 10; i += 1) {
        const failed = pair(
          { turnId: `t_fail_${i}`, at: 1_000 + i, ok: false, traced: 3, errorCount: 1 },
          {},
        );
        turns.push(failed.turn);
        events.push(failed.event);
      }
      const cut = pair({ turnId: "t_cut", at: 9_999, ok: false, aborted: true, errorCount: 1 }, {});
      turns.push(cut.turn);
      events.push(cut.event);
      const r = report({ turns, events });
      assert.equal(r.exitCode, 0);
      assert.ok(codes(r).includes("unverified_turns_present"));
      assert.ok(codes(r).includes("aborted_turns_present"));
      assert.equal(r.journal.unverifiedTurns, MAX_LISTED_TURN_IDS + 11);
      assert.equal(r.journal.unverifiedTurnIds.length, MAX_LISTED_TURN_IDS);
      assert.equal(r.journal.unverifiedTurnIdsTruncated, true);
      assert.deepEqual(r.journal.abortedTurnIds, ["t_cut"]);
    },
  ],
  [
    "an empty journal is information, not a breach",
    () => {
      const r = report();
      assert.equal(r.exitCode, 0);
      assert.deepEqual(codes(r), ["empty_journal"]);
      assert.equal(r.journal.signals.turns, 0);
      assert.equal(r.journal.signals.revertRate, null);
    },
  ],
  [
    "no turn content reaches the report, even from fields the classifier does not read",
    () => {
      // A real TurnRecord carries rate rows with figures; the audit must not
      // echo them. The sentinel stands in for any such payload.
      const { turn, event } = pair({}, {});
      const leaky = { ...turn, rows: [{ monthlyZar: 987654, provider: "Sentinel Scheme" }] };
      const r = report({ turns: [leaky], events: [event] });
      const serialized = JSON.stringify(r) + formatOpsReport(r);
      assert.ok(!serialized.includes("987654"), "a figure leaked into the report");
      assert.ok(!serialized.includes("Sentinel Scheme"), "a row leaked into the report");
      assert.ok(!serialized.includes("2026-12-11T"), "report dates stay day-granular");
    },
  ],
  [
    "findings sort breaches first, then warnings, then info",
    () => {
      const r = report({
        rates: [
          publishedRow({ status: "stale" }),
          indicativeRow({ status: "due-soon", daysUntilStale: 5 }),
        ],
      });
      const severities = r.findings.map((f) => f.severity);
      assert.deepEqual(severities, ["breach", "warning", "info"]);
    },
  ],
  [
    "the issue builder is actionable on warnings, carries blank checklists, and keeps the dedupe title",
    () => {
      const r = report({ rates: [publishedRow({ status: "stale" })] });
      const issue = buildOpsIssue(r);
      assert.equal(issue.actionable, true);
      assert.equal(issue.title, OPS_AUDIT_ISSUE_TITLE);
      assert.equal(issue.title, "Ops audit: rate or journal findings need attention");
      assert.equal(issue.label, OPS_AUDIT_ISSUE_LABEL);
      assert.match(issue.body, /\[breach\] `stale_rate_card`/);
      assert.match(issue.body, /TODO figures per dependant class/);
      assert.ok(!issue.body.includes("Fixture checklist"), "no failed turns, no fixture section");
    },
  ],
  [
    "the issue builder stays silent on info-only runs and lists unverified turns as fixtures",
    () => {
      const empty = buildOpsIssue(report());
      assert.equal(empty.actionable, false);

      const failed = pair({ turnId: "t_issue", ok: false, traced: 3, errorCount: 1 });
      const r = report({ turns: [failed.turn], events: [failed.event] });
      const issue = buildOpsIssue(r);
      assert.equal(issue.actionable, true);
      assert.match(issue.body, /Convert turn `t_issue` into a grounding replay case/);
    },
  ],
  [
    "no turn content reaches the issue body either",
    () => {
      const { turn, event } = pair({ ok: false, traced: 3, errorCount: 1 });
      const leaky = { ...turn, rows: [{ monthlyZar: 987654, provider: "Sentinel Scheme" }] };
      const issue = buildOpsIssue(report({ turns: [leaky], events: [event] }));
      assert.ok(!issue.body.includes("987654"), "a figure leaked into the issue body");
      assert.ok(!issue.body.includes("Sentinel Scheme"), "a row leaked into the issue body");
    },
  ],
];

describe("ops audit", () => {
  for (const [name, fn] of CASES) {
    it(name, fn);
  }
});
