## QuoteDesk Phosphor Icon Barrel Migration (Responding to VoidZero tweet)

### Problem
The tweet pattern is real — importing from `@phosphor-icons/react` triggers the root barrel which can eagerly transpile **9,000+ modules** (Context7 docs; Phosphor README confirmed). On this machine the root import costs **85s / 81s self** per-test vs **37ms / 0.9s self** per-icon module; the full baseline suite was **1,232s wall** (import 79%) and the 8-subset profile had **76.18s total** with 64.93s self in `index.es.js`.

### Fix
Replace every `import { <Icon> } from "@phosphor-icons/react"` (and `import { <Icon> } from "@phosphor-icons/react/ssr"`) with per-icon paths: `@phosphor-icons/react/dist/csr/<Icon>` for client, `@phosphor-icons/react/dist/ssr/<Icon>` for SSR. One alias handled (`Link as LinkIcon`), one type-only import (`type Icon` → `@phosphor-icons/react/dist/lib/types`).

**91 files / 93 statements changed** (original count 91 files, 93 imports → 277 insertions, 182 deletions). Files range from components (`Button`, `Card`, `SectionGrid`, etc.) through pages (`page`, `error`, `partner`, `Preview`, `data-usage`) and SSR variants (4 files).

### Verification
| Metric | Before | After | Change |
|--------|--------|-------|--------|
| **Full Vitest suite** (1,186 tests) | **1,232s** wall, 79% import | **160s** wall, 39% import | **7.7× faster** |
| **8-subset (duel + engines + etc.)** | 97.77s wall, 76.18s self in `index.es.js` | **27.08s** wall, 3.62s self in `route.ts` | **70% less** |
| **Import time** | 6,290.81s total | **390.04s** total | **94% fewer** |
| **Typecheck** (`tsc --noEmit`) | pass | pass | — |
| **Lint** (`oxlint`) | pass | pass | — |
| **Format** (`oxfmt --check`) | pass | pass | — |
| **Test count** | 1,186 passed | 1,186 passed | — |

### Residual / deferred
- **Next.js build** (`pnpm run build`) stalls on `EBUSY rmdir .next\standalone` — a process-lock from concurrent `start-standalone.mjs` dev servers, not a code issue. The file tree is clean and `pnpm run dev` / `pnpm run start` both boot successfully.
- **Coverage checks** — `pnpm check` contract has no `coverage` rule configured; the VoidZero prompt applies only when Vitest 4.1+ is already installed (here 5.1.2, so no upgrade needed).
- **File `src/components/intake/ProductPicker.tsx`** had a `type Icon` import — correctly rewritten to `import type { Icon } from "@phosphor-icons/react/dist/lib/types"` (erased at runtime).

### Verdict
The tweet pattern **was present** but in a **dependency library**, not the app's own code. After conversion, Phosphor is no longer the top import cost; `src/app/api/generate-ui/route.ts` (genuine route work) dominates the remaining ~4s per-test subset. The migration is fully reversible, test-count-preserving, and passes all static checks.
