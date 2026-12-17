/**
 * The scheduled ops audit: one read-only pass over the two things that age
 * silently, the rate tables and the turn journal.
 *
 * Rate rows come from `collectRows` in scripts/rate-cards.mjs (the freshness
 * rules in ./data/rate-card stay the single owner of what "stale" means), and
 * the journal half reads the same turn records and events the lock loop
 * writes (./runs, ./events). This module only classifies what it is handed:
 * it never reads the store, never writes a data file, and never carries a
 * figure out of a turn. A finding names a turn id and a count, nothing else,
 * so the report is safe to keep as a CI artifact or paste into an issue.
 *
 * Exit semantics mirror `pnpm rate-cards`: a breach (a stale rate row, a lock
 * taken from a failed turn, a journal pair that cannot both be true) exits 1;
 * due-soon rows and failed turns that the check correctly refused are
 * warnings an operator should see, not failures a scheduler should page on.
 * Run with `pnpm ops:audit`. See plans/022-ops-audit-scheduled-watcher.md.
 */
import {
  dedupe,
  rollingRevertRate,
  summarise,
  type AppEvent,
  type RollingRevertRate,
  type Signals,
} from "./events";
import { DEFAULT_REVERT_PAUSE_RATE, DEFAULT_REVERT_PAUSE_WINDOW } from "./kill-switch";
import type { RateCardFreshnessStatus } from "./data/rate-card";

/** One rate dataset row, as `collectRows` reports it. Structural on purpose. */
export interface OpsRateRow {
  group: string;
  label: string;
  kind: "published" | "indicative";
  status: RateCardFreshnessStatus;
  staleFrom: string | null;
  daysUntilStale: number | null;
  sourceUrl: string | null;
}

/** The turn fields the journal invariants read. Structural on purpose: the report must never carry a turn's rows. */
export interface OpsTurn {
  turnId: string;
  at: number;
  ok: boolean;
  aborted?: boolean;
  figures: number;
  traced: number;
  calls: number;
  errorCount: number;
}

export type OpsSeverity = "breach" | "warning" | "info";

export type OpsFindingCode =
  | "stale_rate_card"
  | "due_soon_rate_card"
  | "lock_from_unverified_turn"
  | "aborted_turn_marked_ok"
  | "failed_turn_without_errors"
  | "passing_turn_with_errors"
  | "traced_exceeds_figures"
  | "turn_without_event"
  | "event_without_turn"
  | "turn_event_mismatch"
  | "unverified_turns_present"
  | "aborted_turns_present"
  | "rolling_revert_breach"
  | "figure_reports_present"
  | "empty_journal";

export interface OpsFinding {
  severity: OpsSeverity;
  code: OpsFindingCode;
  message: string;
  /** Rate dataset label or turn id, when the finding is about one thing. */
  subject?: string;
}

/** A refresh draft for one lapsing dataset. Every value is a TODO a person fills from the publisher document. */
export interface OpsRateDraft {
  group: string;
  label: string;
  kind: "published" | "indicative";
  status: RateCardFreshnessStatus;
  staleFrom: string | null;
  daysUntilStale: number | null;
  currentSourceUrl: string | null;
  /** What a person must copy or record before the row may ship. No figure lives here. */
  checklist: string[];
  completesWhen: string;
}

const PUBLISHED_CHECKLIST = [
  "TODO figures per dependant class, copied from the publisher document",
  "TODO child-age and charged-child rule, copied from the publisher document",
  "TODO effectiveFrom, copied from the publisher document",
  "TODO rateCardVersion, copied from the publisher document",
  "TODO sourceUrl, the publisher document URL",
];

const INDICATIVE_CHECKLIST = [
  "TODO revalidation note naming who revalidated the figures",
  "TODO revalidation note naming what they were checked against",
  "TODO effectiveFrom, the revalidation month start",
];

/** Turn ids listed per finding. The count is exact; the list is capped so a bad week cannot flood the report. */
export const MAX_LISTED_TURN_IDS = 50;

export interface OpsReport {
  now: string;
  rates: {
    total: number;
    stale: number;
    dueSoon: number;
    current: number;
    drafts: OpsRateDraft[];
  };
  journal: {
    turns: number;
    signals: Signals;
    /** Revert rate over the last full pause window; null until it fills. */
    rolling: RollingRevertRate;
    unverifiedTurns: number;
    unverifiedTurnIds: string[];
    unverifiedTurnIdsTruncated: boolean;
    abortedTurns: number;
    abortedTurnIds: string[];
    abortedTurnIdsTruncated: boolean;
  };
  findings: OpsFinding[];
  breaches: number;
  warnings: number;
  /** 1 when any finding is a breach, else 0. The scheduler's pass/fail. */
  exitCode: 0 | 1;
}

const byAtThenId = (a: OpsTurn, b: OpsTurn): number =>
  a.at - b.at || (a.turnId < b.turnId ? -1 : a.turnId > b.turnId ? 1 : 0);

function listed(ids: string[]): { shown: string[]; truncated: boolean } {
  return { shown: ids.slice(0, MAX_LISTED_TURN_IDS), truncated: ids.length > MAX_LISTED_TURN_IDS };
}

function draftFor(row: OpsRateRow): OpsRateDraft {
  const published = row.kind === "published";
  return {
    group: row.group,
    label: row.label,
    kind: row.kind,
    status: row.status,
    staleFrom: row.staleFrom,
    daysUntilStale: row.daysUntilStale,
    currentSourceUrl: row.sourceUrl,
    checklist: published ? [...PUBLISHED_CHECKLIST] : [...INDICATIVE_CHECKLIST],
    completesWhen: published
      ? "all five provenance fields copied from the publisher document, and pnpm check:freshness passes"
      : "the choice recorded in the data file header: source published rows, or re-date the vintage with a named revalidation",
  };
}

/**
 * Classifies rate rows and the turn journal into one operator report.
 * Pure over its inputs, so the rules are checkable on synthetic journals
 * in tests/unit/ops-audit.test.js without touching a store.
 */
export function buildOpsReport(input: {
  now: Date;
  rates: readonly OpsRateRow[];
  turns: readonly OpsTurn[];
  events: readonly AppEvent[];
}): OpsReport {
  const findings: OpsFinding[] = [];
  const add = (severity: OpsSeverity, code: OpsFindingCode, message: string, subject?: string) => {
    findings.push({ severity, code, message, ...(subject ? { subject } : {}) });
  };

  // Rates: stale is a breach (the freshness check would fail too), due soon
  // only warns, and either way the operator gets a blank checklist, never a
  // half-filled figure to copy forward.
  const drafts: OpsRateDraft[] = [];
  let stale = 0;
  let dueSoon = 0;
  let current = 0;
  for (const row of input.rates) {
    if (row.status === "stale") {
      stale += 1;
      add(
        "breach",
        "stale_rate_card",
        `${row.label} is stale since ${row.staleFrom ?? "an unreadable date"}. Refresh it from the publisher document or retire it before it prices another period.`,
        row.label,
      );
      drafts.push(draftFor(row));
    } else if (row.status === "due-soon") {
      dueSoon += 1;
      add(
        "warning",
        "due_soon_rate_card",
        `${row.label} lapses on ${row.staleFrom} (in ${row.daysUntilStale} days). Start the refresh now; September documents beat a January failure.`,
        row.label,
      );
      drafts.push(draftFor(row));
    } else {
      current += 1;
    }
  }

  // Journal: map both sides by turn id, the way the store keeps them. A turn
  // and its turn_end event commit in one transaction (see runs.ts), so a
  // one-sided pair or a disagreeing field is a write-path bug, not noise.
  const turnById = new Map<string, OpsTurn>();
  for (const turn of input.turns) turnById.set(turn.turnId, turn);
  const uniqueEvents = dedupe(input.events);
  const turnEndById = new Map<string, AppEvent>();
  for (const event of uniqueEvents) {
    if (event.name === "turn_end" && typeof event.turnId === "string") {
      turnEndById.set(event.turnId, event);
    }
  }

  const sortedTurns = [...turnById.values()].sort(byAtThenId);
  for (const turn of sortedTurns) {
    // Internal consistency, derived from how a TurnRecord is built in
    // runs.ts: ok means no errors and not aborted; a failure carries at
    // least one counted error; traced can never exceed figures.
    if (turn.aborted === true && turn.ok) {
      add(
        "breach",
        "aborted_turn_marked_ok",
        `Turn ${turn.turnId} was cut short but recorded as passing. A truncated stream is not evidence.`,
        turn.turnId,
      );
    }
    if (!turn.ok && turn.errorCount === 0) {
      add(
        "breach",
        "failed_turn_without_errors",
        `Turn ${turn.turnId} failed the check but counted no errors, so the failure cannot be reproduced.`,
        turn.turnId,
      );
    }
    if (turn.ok && turn.errorCount > 0) {
      add(
        "breach",
        "passing_turn_with_errors",
        `Turn ${turn.turnId} passed with ${turn.errorCount} counted errors. The pass and the errors cannot both be true.`,
        turn.turnId,
      );
    }
    if (turn.traced > turn.figures) {
      add(
        "breach",
        "traced_exceeds_figures",
        `Turn ${turn.turnId} traced ${turn.traced} figures out of ${turn.figures} read. More traced than read is impossible.`,
        turn.turnId,
      );
    }

    const event = turnEndById.get(turn.turnId);
    if (!event) {
      add(
        "breach",
        "turn_without_event",
        `Turn ${turn.turnId} is journalled but its turn_end event is missing, so the signals undercount it.`,
        turn.turnId,
      );
      continue;
    }
    const fields = [
      ["turnOk", event.turnOk, turn.ok],
      ["figures", event.figures, turn.figures],
      ["traced", event.traced, turn.traced],
      ["calls", event.calls, turn.calls],
      ["errorCount", event.errorCount, turn.errorCount],
    ] as const;
    for (const [field, eventValue, turnValue] of fields) {
      if (eventValue !== undefined && eventValue !== turnValue) {
        add(
          "breach",
          "turn_event_mismatch",
          `Turn ${turn.turnId} and its event disagree on ${field} (${String(turnValue)} in the turn, ${String(eventValue)} in the event).`,
          turn.turnId,
        );
        break;
      }
    }
  }
  for (const turnId of [...turnEndById.keys()].sort()) {
    if (!turnById.has(turnId)) {
      add(
        "breach",
        "event_without_turn",
        `Event for turn ${turnId} exists but the turn itself does not, so a lock against it would find no evidence.`,
        turnId,
      );
    }
  }

  // The kill switch held or it did not: summarise owns the counting, this
  // audit only names the turns so the breach can be investigated.
  const signals = summarise(input.events);
  if (signals.locksFromUnverifiedTurns > 0) {
    const badLocks = uniqueEvents.filter(
      (event) => event.name === "lock_quote" && event.turnOk === false,
    );
    const ids = listed(badLocks.map((event) => event.turnId ?? event.id));
    add(
      "breach",
      "lock_from_unverified_turn",
      `${signals.locksFromUnverifiedTurns} lock(s) came from turns that failed the check (${ids.shown.join(", ")}). The check must gate every lock; treat this as an incident.`,
    );
  }

  const unverified = sortedTurns.filter((turn) => !turn.ok);
  const aborted = sortedTurns.filter((turn) => turn.aborted === true);
  const unverifiedListed = listed(unverified.map((turn) => turn.turnId));
  const abortedListed = listed(aborted.map((turn) => turn.turnId));
  if (unverified.length > 0) {
    add(
      "warning",
      "unverified_turns_present",
      `${unverified.length} of ${sortedTurns.length} turns failed the rate table check: ${unverifiedListed.shown.join(", ")}${unverifiedListed.truncated ? ", ..." : ""}. Convert these turn ids into grounding fixtures before changing the builder.`,
    );
  }
  if (aborted.length > 0) {
    add(
      "warning",
      "aborted_turns_present",
      `${aborted.length} turn(s) were cut short mid-stream (${abortedListed.shown.join(", ")}${abortedListed.truncated ? ", ..." : ""}). Truncation in the journals is the signal that reopens the output budget question.`,
    );
  }
  // Rolling window verdict (plan 037 "Shipping safely" item 2): the same
  // numbers the route auto-pause uses, surfaced weekly so the operator sees
  // the breach coming before builder-only mode engages on its own.
  const rolling = rollingRevertRate(input.events, { window: DEFAULT_REVERT_PAUSE_WINDOW });
  if (rolling.rate !== null && rolling.rate > DEFAULT_REVERT_PAUSE_RATE) {
    add(
      "warning",
      "rolling_revert_breach",
      `Rolling revert rate ${(rolling.rate * 100).toFixed(1)}% over the last ${rolling.windowTurns} turns exceeds the ${(DEFAULT_REVERT_PAUSE_RATE * 100).toFixed(0)}% pause threshold (${rolling.unverifiedTurns} unverified). The model path pauses to builder-only per category above this line; convert the unverified turn ids into grounding fixtures.`,
    );
  }
  const figureReports = uniqueEvents.filter((event) => event.name === "report_figure");
  if (figureReports.length > 0) {
    const reportIds = listed(
      figureReports.map(
        (event) =>
          `${event.turnId ?? event.id}:${event.productId ?? "unknown"}${event.field ? `:${event.field}` : ""}`,
      ),
    );
    add(
      "warning",
      "figure_reports_present",
      `${figureReports.length} reader figure report(s) await review: ${reportIds.shown.join(", ")}${reportIds.truncated ? ", ..." : ""}. Check the named source row before changing anything; a report is a lead, not proof.`,
    );
  }
  if (sortedTurns.length === 0) {
    add(
      "info",
      "empty_journal",
      "No turns in this store. On a fresh deploy or in CI that is expected; on the operator host it means nothing has been recorded yet.",
    );
  }

  const severityRank: Record<OpsSeverity, number> = { breach: 0, warning: 1, info: 2 };
  findings.sort(
    (a, b) =>
      severityRank[a.severity] - severityRank[b.severity] ||
      (a.code < b.code ? -1 : a.code > b.code ? 1 : 0) ||
      ((a.subject ?? "") < (b.subject ?? "") ? -1 : (a.subject ?? "") > (b.subject ?? "") ? 1 : 0),
  );
  const breaches = findings.filter((finding) => finding.severity === "breach").length;
  const warnings = findings.filter((finding) => finding.severity === "warning").length;

  return {
    now: input.now.toISOString().slice(0, 10),
    rates: { total: input.rates.length, stale, dueSoon, current, drafts },
    journal: {
      turns: sortedTurns.length,
      signals,
      rolling,
      unverifiedTurns: unverified.length,
      unverifiedTurnIds: unverifiedListed.shown,
      unverifiedTurnIdsTruncated: unverifiedListed.truncated,
      abortedTurns: aborted.length,
      abortedTurnIds: abortedListed.shown,
      abortedTurnIdsTruncated: abortedListed.truncated,
    },
    findings,
    breaches,
    warnings,
    exitCode: breaches > 0 ? 1 : 0,
  };
}

const pct = (value: number | null): string =>
  value === null ? "not measured" : `${(value * 100).toFixed(1)}%`;

/** The human report: rates first, then the journal, then every finding, then the blank checklists. */
export function formatOpsReport(report: OpsReport): string {
  const out: string[] = [
    `Ops audit at ${report.now}`,
    "",
    `Rates: ${report.rates.stale} stale, ${report.rates.dueSoon} due soon, ${report.rates.current} current, ${report.rates.total} listed.`,
    `Journal: ${report.journal.turns} turns, revert rate ${pct(report.journal.signals.revertRate)}, ` +
      `${report.journal.signals.locksFromUnverifiedTurns} lock(s) from failed turns.`,
    "",
    `Findings (${report.findings.length}):`,
  ];
  if (report.findings.length === 0) out.push("  (none)");
  for (const finding of report.findings) {
    out.push(`  [${finding.severity}] ${finding.code}: ${finding.message}`);
  }
  if (report.rates.drafts.length > 0) {
    out.push(
      "",
      "Refresh drafts (blank on purpose: a person copies these from the publisher document):",
    );
    for (const draft of report.rates.drafts) {
      out.push(
        "",
        `  ${draft.label} [${draft.group}] ${draft.status}, lapses ${draft.staleFrom ?? "unknown"}` +
          (draft.currentSourceUrl
            ? `, current source ${draft.currentSourceUrl}`
            : ", no publisher document (indicative)"),
      );
      for (const item of draft.checklist) out.push(`    - ${item}`);
      out.push(`    Done when: ${draft.completesWhen}.`);
    }
  }
  out.push(
    "",
    report.exitCode === 1
      ? "Exit 1: breach above. Fix it before trusting the next period's figures."
      : "Exit 0: no breach. Warnings above are the operator's to-do list, not a failure.",
  );
  return out.join("\n");
}

/** The one issue title the weekly workflow dedupes on. Changing it orphans the old issue and opens a twin. */
export const OPS_AUDIT_ISSUE_TITLE = "Ops audit: rate or journal findings need attention";

/** The label the workflow applies so open audit issues are findable as a set. */
export const OPS_AUDIT_ISSUE_LABEL = "ops-audit";

export interface OpsIssue {
  /** True when any finding is above info severity. Info-only runs (a fresh CI store) stay silent. */
  actionable: boolean;
  title: string;
  label: string;
  body: string;
}

/**
 * Renders a report as a GitHub issue body: findings, blank refresh
 * checklists, and one checkbox per unverified turn to convert into a
 * grounding fixture. Carries the same no-figures rule as the report, so
 * the issue is safe to paste anywhere. The workflow dedupes on
 * title+label: it comments on the open issue instead of opening twins.
 */
export function buildOpsIssue(report: OpsReport): OpsIssue {
  const actionable = report.findings.some((finding) => finding.severity !== "info");
  const lines: string[] = [
    `Automated findings from \`pnpm ops:audit\` at ${report.now} (plan 022). ` +
      "Refresh figures by hand from publisher documents; nothing here fills one in.",
    "",
    `Rates: ${report.rates.stale} stale, ${report.rates.dueSoon} due soon, ${report.rates.current} current. ` +
      `Journal: ${report.journal.turns} turns, ${report.journal.unverifiedTurns} failed the check, ` +
      `${report.journal.signals.locksFromUnverifiedTurns} lock(s) from failed turns.`,
    "",
    "## Findings",
    "",
  ];
  if (report.findings.length === 0) lines.push("- none");
  for (const finding of report.findings) {
    lines.push(
      `- [${finding.severity}] \`${finding.code}\`${finding.subject ? ` (${finding.subject})` : ""}: ${finding.message}`,
    );
  }
  if (report.rates.drafts.length > 0) {
    lines.push("", "## Refresh checklists (blank on purpose)", "");
    for (const draft of report.rates.drafts) {
      lines.push(
        `- [ ] ${draft.label} [${draft.group}] lapses ${draft.staleFrom ?? "unknown"}: ${draft.completesWhen}.`,
      );
      for (const item of draft.checklist) lines.push(`  - ${item}`);
    }
  }
  if (report.journal.unverifiedTurnIds.length > 0) {
    lines.push("", "## Fixture checklist", "");
    for (const turnId of report.journal.unverifiedTurnIds) {
      lines.push(
        `- [ ] Convert turn \`${turnId}\` into a grounding replay case (the pattern in tests/unit/grounding.test.js)`,
      );
    }
    if (report.journal.unverifiedTurnIdsTruncated) {
      lines.push(
        `- [ ] And the remaining unverified turns beyond the ${MAX_LISTED_TURN_IDS} listed: see the full report artifact`,
      );
    }
  }
  lines.push(
    "",
    "The full JSON report is in the workflow run's `ops-audit-report` artifact. " +
      "This issue is updated by a fresh comment on each weekly run while findings persist; close it when the findings clear.",
  );
  return {
    actionable,
    title: OPS_AUDIT_ISSUE_TITLE,
    label: OPS_AUDIT_ISSUE_LABEL,
    body: lines.join("\n"),
  };
}
