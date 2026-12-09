// The decision endpoint is the pause in the loop, so its rules are checked on the live
// code. Run with `pnpm check:decisions`. No model, no network, no build.

import "./lib/alias-hooks.mjs";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, utimes, writeFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// The store resolves DATA_DIR lazily, so it is set before the first import that opens
// the store, and the checks get their own throwaway directory.
const DATA = await mkdtemp(join(tmpdir(), "truequote-decisions-"));
process.env.DATA_DIR = DATA;

const { openRunJournal, pruneJournalRetention, readTurnsFrom, recordTurn } =
  await import("../src/lib/runs.ts");
const { DECISION_WINDOW_MS, appendDecision, confirmDecision, proposeDecision, readDecisionsFrom } =
  await import("../src/lib/decisions.ts");
const { closeStore, store } = await import("../src/lib/db.ts");
const { eraseChat } = await import("../src/lib/erasure.ts");
const { readEvents } = await import("../src/lib/event-store.ts");
const { summarise } = await import("../src/lib/events.ts");
const { searchCredit } = await import("../src/lib/engine/credit.ts");
const { searchHomeLoan } = await import("../src/lib/engine/home-loan.ts");
const { searchCreditCard } = await import("../src/lib/engine/credit-card.ts");
const { searchMedical } = await import("../src/lib/engine/medical.ts");

const CHAT = "checkchat";
const NOW = Date.now();
const STORE = join(DATA, "truequote.db");

/** Makes one kind of event fail on insert, from a second connection, like a full disk. */
function failEvent(trigger, name) {
  const db = new DatabaseSync(STORE);
  db.exec(
    `CREATE TRIGGER ${trigger} BEFORE INSERT ON events WHEN NEW.name = '${name}' BEGIN SELECT RAISE(ABORT, 'refused'); END`,
  );
  db.close();
}

function allowEvent(trigger) {
  const db = new DatabaseSync(STORE);
  db.exec(`DROP TRIGGER IF EXISTS ${trigger}`);
  db.close();
}

// A row the rate table could have produced, used for the turn-shaped checks. Real turns
// carry the category their tool reads, which is what stops a card relabelling a table.
const ROWS = [
  {
    productId: "check-plan",
    provider: "Check Scheme",
    name: "Check Plan",
    monthlyZar: 1234.56,
    finePrintCatch: "First year excludes one condition.",
    category: "medical",
  },
];

await recordTurn({
  turnId: "turn_ok",
  chatId: CHAT,
  at: NOW - 60_000,
  ok: true,
  figures: 4,
  traced: 4,
  calls: 2,
  errorCount: 0,
  rows: ROWS,
});

await recordTurn({
  turnId: "turn_bad",
  chatId: CHAT,
  at: NOW - 60_000,
  ok: false,
  figures: 4,
  traced: 3,
  calls: 2,
  errorCount: 1,
  rows: ROWS,
});

// A provider the registry knows, so lock-time details can be checked against it.
const DISCOVERY_ROWS = [
  {
    productId: "check-discovery",
    provider: "Discovery Health",
    name: "Discovery Check Plan",
    monthlyZar: 1500,
    finePrintCatch: "Day-to-day care is paid from a savings account.",
    category: "medical",
  },
];

await recordTurn({
  turnId: "turn_details",
  chatId: CHAT,
  at: NOW - 60_000,
  ok: true,
  figures: 2,
  traced: 2,
  calls: 1,
  errorCount: 0,
  rows: DISCOVERY_ROWS,
});

const quote = (overrides = {}) => ({
  productId: "check-plan",
  category: "medical",
  provider: "Check Scheme",
  name: "Check Plan",
  monthlyZar: 1234.56,
  ...overrides,
});

const propose = (request = {}) => proposeDecision({ chatId: CHAT, quote: quote(), ...request });

/** A mistake in the browser must never reach the decision log as a lock. */
const refuses = async (request, code) => {
  const result = await propose(request);
  assert.equal(result.status, "blocked");
  assert.equal(result.code, code);
  assert.ok(typeof result.message === "string" && result.message.length > 20);
  return result;
};

const medical = searchMedical({ children: 1 });
const medicalOption = medical.options[0];
const credit = searchCredit({ principalZar: 50000, termMonths: 24 });
const creditOption = credit.options[0];

const CASES = [
  [
    "a quote the rate table backs is proposed",
    async () => {
      const result = await propose({ turnId: "turn_ok" });
      assert.equal(result.status, "proposed");
      assert.ok(typeof result.decisionId === "string" && result.decisionId.length > 0);
      assert.deepEqual(result.quote, quote());
      assert.equal(result.evidence.turnId, "turn_ok");
      assert.equal(result.evidence.ok, true);
      assert.equal(result.evidence.figures, 4);
    },
  ],
  [
    "the sheet cannot lock a figure that is not in the rate table row",
    async () => {
      const result = await refuses(
        { turnId: "turn_ok", quote: quote({ monthlyZar: 1200 }) },
        "price_mismatch",
      );
      assert.match(result.message, /1\s?234/);
      assert.match(result.message, /1\s?200/);
    },
  ],
  [
    "a product the turn never priced is refused",
    async () => {
      await refuses(
        { turnId: "turn_ok", quote: quote({ productId: "not-a-plan" }) },
        "unknown_product",
      );
    },
  ],
  [
    "the provider and the product name must match the row",
    async () => {
      await refuses(
        { turnId: "turn_ok", quote: quote({ provider: "Imaginary Insurer" }) },
        "provider_mismatch",
      );
      await refuses(
        { turnId: "turn_ok", quote: quote({ name: "Imaginary Plan" }) },
        "name_mismatch",
      );
    },
  ],
  [
    "a turn that failed the check cannot be locked",
    async () => {
      await refuses({ turnId: "turn_bad" }, "unverified_turn");
    },
  ],
  [
    "a quote cannot be locked under another table's category",
    async () => {
      await refuses(
        { turnId: "turn_ok", quote: quote({ category: "credit" }) },
        "category_mismatch",
      );
    },
  ],
  [
    "a turn the server never saw is refused",
    async () => {
      await refuses({ turnId: "turn_missing" }, "unknown_turn");
    },
  ],
  [
    "a live panel lock is checked against the engine's own rows",
    async () => {
      const result = await propose({
        live: { category: "medical", inputs: { children: 1 } },
        quote: quote({
          productId: medicalOption.planId,
          provider: medicalOption.scheme,
          name: medicalOption.plan,
          monthlyZar: medicalOption.monthlyPremiumZar,
        }),
      });
      assert.equal(result.status, "proposed");

      await refuses(
        {
          live: { category: "medical", inputs: { children: 1 } },
          quote: quote({
            productId: medicalOption.planId,
            provider: medicalOption.scheme,
            name: medicalOption.plan,
            monthlyZar: Math.round((medicalOption.monthlyPremiumZar + 10) * 100) / 100,
          }),
        },
        "price_mismatch",
      );

      const loan = await propose({
        live: { category: "credit", inputs: { principalZar: 50000, termMonths: 24 } },
        quote: quote({
          productId: creditOption.offerId,
          category: "credit",
          provider: creditOption.lender,
          name: creditOption.product,
          monthlyZar: creditOption.monthlyTotalZar,
        }),
      });
      assert.equal(loan.status, "proposed");

      const home = searchHomeLoan({ principalZar: 2000000, termMonths: 240 }).options[0];
      const homeLoan = await propose({
        live: {
          category: "credit",
          liveKind: "home-loan",
          inputs: { principalZar: 2000000, termMonths: 240 },
        },
        quote: quote({
          productId: home.offerId,
          category: "credit",
          provider: home.lender,
          name: home.product,
          monthlyZar: home.monthlyTotalZar,
        }),
      });
      assert.equal(homeLoan.status, "proposed");

      const card = searchCreditCard({ balanceZar: 40000, monthlyPaymentZar: 2500 }).options[0];
      const cardLock = await propose({
        live: {
          category: "credit",
          liveKind: "credit-card",
          inputs: { balanceZar: 40000, monthlyPaymentZar: 2500 },
        },
        quote: quote({
          productId: card.offerId,
          category: "credit",
          provider: card.lender,
          name: card.product,
          monthlyZar: card.monthlyPaymentZar,
        }),
      });
      assert.equal(cardLock.status, "proposed");
    },
  ],
  [
    "a live lock still needs a turn that passed the check",
    async () => {
      await refuses(
        {
          turnId: "turn_bad",
          live: { category: "medical", inputs: { children: 1 } },
          quote: quote({
            productId: medicalOption.planId,
            provider: medicalOption.scheme,
            name: medicalOption.plan,
            monthlyZar: medicalOption.monthlyPremiumZar,
          }),
        },
        "unverified_turn",
      );
    },
  ],
  [
    "confirming issues the reference and times the decision",
    async () => {
      const proposed = await propose({ turnId: "turn_ok" });
      assert.equal(proposed.status, "proposed");
      const bound = await confirmDecision({ decisionId: proposed.decisionId, consent: true });
      assert.equal(bound.status, "bound");
      assert.match(bound.reference, /^CC-\d{4}-[A-Z0-9]{6}$/);
      assert.ok(typeof bound.decisionMs === "number" && bound.decisionMs > 0);
    },
  ],
  [
    "confirming twice returns the same reference",
    async () => {
      const proposed = await propose({ turnId: "turn_ok" });
      assert.equal(proposed.status, "proposed");
      const first = await confirmDecision({ decisionId: proposed.decisionId, consent: true });
      const second = await confirmDecision({ decisionId: proposed.decisionId, consent: true });
      assert.equal(first.status, "bound");
      assert.equal(second.status, "bound");
      assert.equal(second.reference, first.reference);
    },
  ],
  [
    "a callback request is stored with the bound decision",
    async () => {
      const proposed = await propose({ turnId: "turn_ok" });
      assert.equal(proposed.status, "proposed");
      const bound = await confirmDecision({
        decisionId: proposed.decisionId,
        consent: true,
        callbackRequested: true,
      });
      assert.equal(bound.status, "bound");
      assert.equal(bound.callbackRequested, true);

      const stored = readDecisionsFrom(store()).find(
        (record) => record.type === "bound" && record.id === proposed.decisionId,
      );
      assert.equal(stored?.callbackRequested, true);

      // A second tap cannot retroactively add or remove the callback choice.
      const again = await confirmDecision({
        decisionId: proposed.decisionId,
        consent: true,
        callbackRequested: false,
      });
      assert.equal(again.status, "bound");
      assert.equal(again.callbackRequested, true);

      const events = await readEvents();
      const bind = events.find((event) => event.id === `bind:${bound.reference}`);
      assert.equal(bind?.callbackRequested, true);
    },
  ],
  [
    "a decision the server never recorded cannot be confirmed",
    async () => {
      const result = await confirmDecision({ decisionId: "no-such-decision", consent: true });
      assert.equal(result.status, "blocked");
      assert.equal(result.code, "unknown_decision");
    },
  ],
  [
    "binding without consent is refused",
    async () => {
      const proposed = await propose({ turnId: "turn_ok" });
      assert.equal(proposed.status, "proposed");
      const result = await confirmDecision({ decisionId: proposed.decisionId, consent: false });
      assert.equal(result.status, "blocked");
      assert.equal(result.code, "consent_required");
    },
  ],
  [
    "a proposal older than the window expires",
    async () => {
      const id = "expired-decision";
      await appendDecision({
        type: "pending",
        id,
        chatId: CHAT,
        at: NOW - DECISION_WINDOW_MS - 5_000,
        turnId: "turn_ok",
        turnAt: NOW - DECISION_WINDOW_MS - 65_000,
        turnOk: true,
        evidence: "turn",
        quote: quote(),
      });
      const result = await confirmDecision({ decisionId: id, consent: true });
      assert.equal(result.status, "blocked");
      assert.equal(result.code, "expired_decision");
    },
  ],
  [
    "the event log carries the server's view of the loop",
    async () => {
      const events = await readEvents();
      const ids = new Set(events.map((event) => event.id));
      assert.equal(ids.size, events.length, "event ids are unique");

      const lock = events.find(
        (event) => event.name === "lock_quote" && event.turnId === "turn_ok",
      );
      assert.ok(lock, "a lock was recorded with its turn");
      assert.equal(lock.turnOk, true);
      assert.ok(typeof lock.decisionMs === "number" && lock.decisionMs > 0);

      const bind = events.find((event) => event.name === "bind_cover");
      assert.ok(bind, "the bind was recorded");
      assert.match(bind.reference, /^CC-\d{4}-[A-Z0-9]{6}$/);

      const refused = events.filter((event) => event.name === "lock_blocked");
      assert.ok(refused.some((event) => event.code === "price_mismatch"));
      assert.ok(refused.some((event) => event.code === "unverified_turn"));

      assert.equal(
        summarise(events).locksFromUnverifiedTurns,
        0,
        "no lock came from a failed turn",
      );
    },
  ],
  [
    "a failed write leaves neither the decision nor its event",
    async () => {
      // The proposal and its lock event are one transaction. When the second insert
      // fails, the first must go with it, or the log would count a lock nothing stored.
      const decisions = readDecisionsFrom(store()).length;
      const events = (await readEvents()).length;
      failEvent("refuse_lock", "lock_quote");
      try {
        await assert.rejects(propose({ turnId: "turn_ok" }));
      } finally {
        allowEvent("refuse_lock");
      }
      assert.equal(
        readDecisionsFrom(store()).length,
        decisions,
        "no proposal survived the rollback",
      );
      assert.equal((await readEvents()).length, events, "no lock event survived the rollback");
    },
  ],
  [
    "a failed bind leaves neither the reference nor its event",
    async () => {
      // Same commitment on the other side of the pause: a reference without its event
      // would be a policy the audit trail cannot explain.
      const proposed = await propose({ turnId: "turn_ok" });
      assert.equal(proposed.status, "proposed");
      const decisions = readDecisionsFrom(store()).length;
      const events = (await readEvents()).length;
      failEvent("refuse_bind", "bind_cover");
      try {
        await assert.rejects(confirmDecision({ decisionId: proposed.decisionId, consent: true }));
      } finally {
        allowEvent("refuse_bind");
      }
      assert.equal(
        readDecisionsFrom(store()).length,
        decisions,
        "no bound row survived the rollback",
      );
      assert.equal((await readEvents()).length, events, "no bind event survived the rollback");

      // The proposal is still confirmable afterwards, with one reference and one event.
      const bound = await confirmDecision({ decisionId: proposed.decisionId, consent: true });
      assert.equal(bound.status, "bound");
      assert.equal(readDecisionsFrom(store()).length, decisions + 1);
    },
  ],
  [
    "provider details are validated and stored with the decision",
    async () => {
      const discoveryQuote = quote({
        productId: "check-discovery",
        provider: "Discovery Health",
        name: "Discovery Check Plan",
        monthlyZar: 1500,
      });
      const proposed = await propose({ turnId: "turn_details", quote: discoveryQuote });
      assert.equal(proposed.status, "proposed");

      // A field the provider does not use is refused, and the proposal survives.
      const refused = await confirmDecision({
        decisionId: proposed.decisionId,
        consent: true,
        details: { children: 2 },
      });
      assert.equal(refused.status, "blocked");
      assert.equal(refused.code, "invalid_details");

      const bound = await confirmDecision({
        decisionId: proposed.decisionId,
        consent: true,
        details: { province: "Gauteng", chronicSpend: 800 },
      });
      assert.equal(bound.status, "bound");
      assert.deepEqual(bound.details, { province: "Gauteng", chronicSpend: 800 });

      const stored = readDecisionsFrom(store()).find(
        (row) => row.type === "bound" && row.id === proposed.decisionId,
      );
      assert.deepEqual(stored.details, { province: "Gauteng", chronicSpend: 800 });
    },
  ],
  [
    "a failed turn journal leaves neither the turn nor its event",
    async () => {
      // The third commitment, through the same door a real stream uses: a turn that the
      // event log did not count must not exist, and an uncounted turn must not exist.
      const turns = readTurnsFrom(store()).length;
      const events = (await readEvents()).length;
      const journal = await openRunJournal("txcheck");
      failEvent("refuse_turn", "turn_end");
      try {
        await journal.push({ type: "start", messageId: "turn_tx" });
        await assert.rejects(journal.end());
      } finally {
        allowEvent("refuse_turn");
        await journal.abort();
      }
      assert.equal(readTurnsFrom(store()).length, turns, "no turn row survived the rollback");
      assert.equal((await readEvents()).length, events, "no turn event survived the rollback");
    },
  ],
  [
    "retention prunes old turns, decisions, events and stream files, keeps recent ones",
    async () => {
      const oldAt = NOW - 40 * 24 * 60 * 60 * 1000;
      await recordTurn({
        turnId: "turn_ancient",
        chatId: CHAT,
        at: oldAt,
        ok: true,
        figures: 1,
        traced: 1,
        calls: 1,
        errorCount: 0,
        rows: ROWS,
      });
      const streams = join(DATA, "streams");
      await mkdir(streams, { recursive: true });
      const ancient = join(streams, "ancientchat.sse");
      const fresh = join(streams, "freshchat.sse");
      await writeFile(ancient, "data: {}\n", "utf8");
      await writeFile(fresh, "data: {}\n", "utf8");
      const oldDate = new Date(oldAt);
      await utimes(ancient, oldDate, oldDate);

      // Decisions and events age out on the same window, not just turns.
      const db = store();
      db.prepare(
        "INSERT INTO decisions (id, type, at, reference, body) VALUES (?, ?, ?, ?, ?)",
      ).run("ancient-decision", "pending", oldAt, null, "{}");
      db.prepare(
        "INSERT INTO decisions (id, type, at, reference, body) VALUES (?, ?, ?, ?, ?)",
      ).run("recent-decision", "pending", NOW, null, "{}");
      db.prepare("INSERT INTO events (id, name, at, body) VALUES (?, ?, ?, ?)").run(
        "ancient-event",
        "turn_end",
        oldAt,
        "{}",
      );

      const pruned = await pruneJournalRetention(NOW, 30);
      assert.ok(pruned.turns >= 1, "the ancient turn should be pruned");
      assert.ok(pruned.files >= 1, "the ancient stream file should be pruned");
      assert.ok(pruned.decisions >= 1, "the ancient decision should be pruned");
      assert.ok(pruned.events >= 1, "the ancient event should be pruned");
      const ids = readTurnsFrom(store()).map((turn) => turn.turnId);
      assert.ok(!ids.includes("turn_ancient"), "ancient turn survived pruning");
      assert.ok(ids.includes("turn_ok"), "recent turn was pruned");
      const decisionIds = db
        .prepare("SELECT id FROM decisions")
        .all()
        .map((row) => row.id);
      assert.ok(!decisionIds.includes("ancient-decision"), "ancient decision survived");
      assert.ok(decisionIds.includes("recent-decision"), "recent decision was pruned");
      const eventIds = db
        .prepare("SELECT id FROM events")
        .all()
        .map((row) => row.id);
      assert.ok(!eventIds.includes("ancient-event"), "ancient event survived");
    },
  ],
  [
    "erasure removes one chat's files, turns, decisions and events, nothing else",
    async () => {
      const db = store();
      await recordTurn({
        turnId: "turn_erase_me",
        chatId: "erasechat",
        at: NOW,
        ok: true,
        figures: 1,
        traced: 1,
        calls: 1,
        errorCount: 0,
        rows: ROWS,
      });
      const streams = join(DATA, "streams");
      await writeFile(join(streams, "erasechat.sse"), "data: {}\n", "utf8");
      await writeFile(join(streams, "erasechat.done"), "", "utf8");
      const pending = JSON.stringify({
        type: "pending",
        id: "erase-decision",
        chatId: "erasechat",
        at: NOW,
        turnId: "turn_erase_me",
        turnAt: NOW,
        turnOk: true,
        evidence: "turn",
        quote: {},
      });
      const bound = JSON.stringify({
        type: "bound",
        id: "erase-decision",
        at: NOW,
        consent: true,
        reference: "CC-2026-ERASE1",
        callbackRequested: true,
        details: { chronicSpend: "R1 250" },
      });
      db.prepare(
        "INSERT INTO decisions (id, type, at, reference, body) VALUES (?, ?, ?, ?, ?)",
      ).run("erase-decision", "pending", NOW, null, pending);
      db.prepare(
        "INSERT INTO decisions (id, type, at, reference, body) VALUES (?, ?, ?, ?, ?)",
      ).run("erase-decision", "bound", NOW, "CC-2026-ERASE1", bound);
      db.prepare("INSERT INTO events (id, name, at, body) VALUES (?, ?, ?, ?)").run(
        "turn:turn_erase_me",
        "turn_end",
        NOW,
        JSON.stringify({
          id: "turn:turn_erase_me",
          name: "turn_end",
          at: NOW,
          turnId: "turn_erase_me",
        }),
      );

      const result = await eraseChat("erasechat");
      assert.equal(result.turns, 1);
      assert.equal(result.decisions, 2);
      assert.equal(result.events, 1);
      assert.equal(result.files, 2);
      const ids = readTurnsFrom(store()).map((turn) => turn.turnId);
      assert.ok(!ids.includes("turn_erase_me"), "erased turn survived");
      assert.ok(ids.includes("turn_ok"), "another chat's turn was erased");
      const decisionIds = db
        .prepare("SELECT id FROM decisions")
        .all()
        .map((row) => row.id);
      assert.ok(!decisionIds.includes("erase-decision"), "erased decision survived");
      const eventIds = db
        .prepare("SELECT id FROM events")
        .all()
        .map((row) => row.id);
      assert.ok(!eventIds.includes("turn:turn_erase_me"), "erased event survived");
      const { access } = await import("node:fs/promises");
      await assert.rejects(access(join(streams, "erasechat.sse")));
      await assert.rejects(access(join(streams, "erasechat.done")));
      // Erasing again is a clean zero, and an unsafe id erases nothing.
      assert.deepEqual(await eraseChat("erasechat"), {
        chatId: "erasechat",
        turns: 0,
        decisions: 0,
        events: 0,
        files: 0,
      });
      assert.equal((await eraseChat("../nope")).turns, 0);
    },
  ],
];

export async function run() {
  let failed = 0;
  const width = Math.max(...CASES.map(([name]) => name.length));

  console.log("decision check");

  try {
    for (const [index, [name, check]] of CASES.entries()) {
      try {
        await check();
        console.log(`  pass  ${String(index + 1).padStart(2)}. ${name.padEnd(width)}`);
      } catch (error) {
        failed += 1;
        console.log(`  FAIL  ${String(index + 1).padStart(2)}. ${name.padEnd(width)}`);
        console.log(`        ${error.message}`);
      }
    }
  } finally {
    closeStore();
    await rm(DATA, { recursive: true, force: true });
  }

  console.log(`\n${CASES.length - failed}/${CASES.length} decision rules held`);
  return { failed, total: CASES.length };
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === pathToFileURL(fileURLToPath(import.meta.url)).href
) {
  const { failed } = await run();
  process.exit(failed === 0 ? 0 : 1);
}
