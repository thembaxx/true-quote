# 002 — Move the risk-balance bars with transforms

- **Status**: DONE
- **Commit**: 50a051f
- **Severity**: HIGH
- **Category**: Performance
- **Estimated scope**: 1 file, small

## Problem

`src/components/live/RiskBalance.tsx` animates `width` in three places. These bars sit in the
what-if panels and are recomputed on every slider move, so each update forces layout.

```tsx
// src/components/live/RiskBalance.tsx:28-34 — current
      <span aria-hidden className="relative h-2 flex-1 overflow-hidden rounded-full bg-line/60">
        <motion.span
          initial={{ width: 0 }}
          animate={{ width: `${widthPct}%` }}
          transition={spring.gentle}
          className={`${BAR} ${tone === "accent" ? "bg-accent-fill" : "bg-warn/80"}`}
        />
      </span>
```

```tsx
// src/components/live/RiskBalance.tsx:92-105 — current
          <div aria-hidden className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-line/60">
            <motion.span
              initial={{ width: 0 }}
              animate={{ width: `${leftPct}%` }}
              transition={spring.gentle}
              className={`${BAR} bg-accent-fill`}
            />
            <motion.span
              initial={{ width: 0 }}
              animate={{ width: `${rightPct}%` }}
              transition={spring.gentle}
              className={`${BAR} bg-warn/80`}
            />
          </div>
```

## Target

Compare rows: scale the full-width fill from the left edge inside the existing clipped track.

```tsx
// src/components/live/RiskBalance.tsx:28-34 — target
      <span aria-hidden className="relative h-2 flex-1 overflow-hidden rounded-full bg-line/60">
        <motion.span
          initial={{ scaleX: 0 }}
          animate={{ scaleX: widthPct / 100 }}
          transition={spring.gentle}
          style={{ transformOrigin: "left" }}
          className={`${BAR} w-full ${tone === "accent" ? "bg-accent-fill" : "bg-warn/80"}`}
        />
      </span>
```

Split bar: keep the accent bar full and slide the warn overlay in from the right by `leftPct`. The
boundary lands exactly at `leftPct`, both caps stay round, and only `x` animates.

```tsx
// src/components/live/RiskBalance.tsx:92-105 — target
          <div aria-hidden className="relative mt-3 flex h-2.5 overflow-hidden rounded-full bg-line/60">
            <span className={`${BAR} w-full bg-accent-fill`} />
            <motion.span
              initial={{ x: "100%" }}
              animate={{ x: `${leftPct}%` }}
              transition={spring.gentle}
              className={`${BAR} absolute inset-0 bg-warn/80`}
            />
          </div>
```

`rightPct` is still used by the percentage captions at lines 108-109, so keep it.

## Repo conventions to follow

- `src/components/cards/AnnualCostCard.tsx:100-115` is the exemplar: `transformOrigin` set inline,
  `scaleX` animated, never `width`.
- `spring.gentle` is the existing token for card and bar motion (`src/lib/motion.ts:17`).

## Steps

1. Replace the `CompareRow` motion span (lines 29-34) with the target above.
2. Replace the split-bar block (lines 92-105) with the target above.
3. Leave `leftPct`, `rightPct`, `max`, and the captions untouched.

## Boundaries

- Do NOT change the arithmetic, labels, caption, or `mode` behaviour.
- Do NOT touch `RiskBalance` callers in the live panels.
- Do NOT add dependencies or tokens.
- If the code has drifted from the commit stamp, STOP and report.

## Verification

- **Mechanical**: `pnpm typecheck`, `pnpm lint`, `pnpm check` → all pass.
- **Feel check**: open a comparison with a what-if panel and move the inputs:
  - The split bar's warn boundary tracks `leftPct` with no lag, and the bar always spans the full
    track at both extremes (0% and 100%).
  - In Compare mode both rows grow from the left and their right caps stay round.
  - DevTools Performance during a drag: no Layout entries from these bars.
  - With `prefers-reduced-motion` on, the bars jump straight to each value.
- **Done when**: no `width` animation remains in `RiskBalance.tsx` and the split boundary matches
  the displayed percentages.
