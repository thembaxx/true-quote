# 003 — Replace the streaming shimmer's background-position sweep

- **Status**: DONE
- **Commit**: 50a051f
- **Severity**: MEDIUM
- **Category**: Performance
- **Estimated scope**: 1 file, small

## Problem

The streaming "Thinking" shimmer animates `background-position`, a paint-only property, in an
infinite loop for the whole duration of a response:

```tsx
// src/components/easyui/ai-response.tsx:517-533 — current
const Shimmer: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const reduce = useReducedMotion();
  return (
    <motion.span
      className="bg-clip-text text-transparent"
      style={{
        backgroundImage:
          "linear-gradient(90deg, var(--color-ink-subtle) 35%, var(--color-ink) 50%, var(--color-ink-subtle) 65%)",
        backgroundSize: "250% 100%",
      }}
      animate={reduce ? undefined : { backgroundPosition: ["120% 0", "-120% 0"] }}
      transition={reduce ? undefined : { repeat: Infinity, duration: 1.8, ease: "linear" }}
    >
      {children}
    </motion.span>
  );
};
```

Every frame repaints the text area instead of compositing, and the animation runs exactly while the
device is also streaming tokens.

## Target

Keep the same "alive" signal with a composited opacity pulse of a highlighted copy. The visual
changes from a sweeping gradient to a breathing highlight; that is intentional and the only
transform-free way to keep a text-clipped gradient without duplicating the gradient layer.

```tsx
// src/components/easyui/ai-response.tsx:517-533 — target
const Shimmer: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const reduce = useReducedMotion();
  return (
    <span className="relative inline-block">
      <span className="text-ink-subtle">{children}</span>
      {!reduce && (
        <motion.span
          aria-hidden
          className="pointer-events-none absolute inset-0 text-ink"
          animate={{ opacity: [0, 0.85, 0] }}
          transition={{ repeat: Infinity, duration: 1.8, ease: "easeInOut" }}
        >
          {children}
        </motion.span>
      )}
    </span>
  );
};
```

## Repo conventions to follow

- `useReducedMotion()` is already imported and used in this file (`ai-response.tsx:518`).
- The app's own looping indicators animate only `opacity`/`scale`: `src/components/ui/Dots.tsx:27-38`.
- Colour comes from tokens (`text-ink-subtle`, `text-ink`), never raw hex.

## Steps

1. Replace the `Shimmer` body (lines 520-532) with the target above.
2. Keep the component name and export usage at `ai-response.tsx:567` (`<Shimmer>Thinking</Shimmer>`)
   unchanged.
3. Confirm `useReducedMotion` is still used in the file (it is, in this component and elsewhere).

## Boundaries

- Do NOT change the "Thinking" label, its placement, or the surrounding header.
- Do NOT change other animations in `ai-response.tsx`.
- Do NOT add dependencies.
- If the code has drifted from the commit stamp, STOP and report.

## Verification

- **Mechanical**: `pnpm typecheck`, `pnpm lint`, `pnpm check` → all pass.
- **Feel check**: run a streaming answer and watch the "Thinking" label:
  - It breathes between muted and full ink, with no horizontal sweep and no text shifting.
  - The label never moves or changes width during the pulse.
  - With `prefers-reduced-motion` on, it is static muted text with no pulse.
  - In DevTools Performance while streaming, the shimmer produces Paint only for opacity
    changes, not repeated full-text repaints.
- **Done when**: `backgroundPosition` is gone from the file and the label remains legible in both
  themes.
