# 042 — Undo & edit + status-language spec (implementation)

## Status: IMPLEMENTED (client-side only)

## 1. Undo & edit (LockQuoteSheet receipt)

**Contract (client-side only — server record persists):**

- The bound receipt exposes an "Undo & edit" button.
- Tapping it clears the local `bound` state (`setBound(null)`) and resets `callbackRecorded`.
- The server-side decision record is **not** reverted; a subsequent save creates a new dated record.
- Label uses an ellipsis ("Undo & edit…") to signal it re-opens a revision step, per the DESIGN.md / Ack interaction grammar.
- No fake server undo semantics are claimed; the button's aria-label states "Reopen details to revise and re-save".

**Out of scope (needs `/api/decision` spec):** true server-side undo with idempotency key + undo window. Tracked separately.

## 2. Status language (ComparisonLibrary saved checks)

**State → label → tone mapping:**

| State          | Condition                                    | Label              | Tone    |
| -------------- | -------------------------------------------- | ------------------ | ------- |
| needs-recheck  | `changedSources()` reports rate source drift | "Needs rechecking" | catch   |
| saved-decision | `decisions > 0` and no drift                 | "Saved decision"   | verify  |
| in-progress    | neither                                      | "In progress"      | neutral |

- Labels use middots as structural glue where composed (e.g. "Needs rechecking · 2").
- Badges render inside the existing card footprint (in-place state switching, no new route/modal).
- Copy is derived only from existing data (`reminderStatus`, `changedSources`, decision count) — no invented figures.

## 3. Files

- `src/components/LockQuoteSheet.tsx` — "Undo & edit…" button on bound receipt.
- `src/components/ComparisonLibrary.tsx` — Badge status language (already shipped; verified).
