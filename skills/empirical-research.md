# /empirical-research: Research New Asks and Ideas Against Principles and Skills

**Purpose**: Empirically check new requests and ideas against existing principles and skills before implementation. This is the feedback loop that prevents drift and keeps the system grounded. In the QuoteDesk project, this skill is integrated with `pnpm eval:agents` as the deterministic gate.

**Research Process**:

1. **State the principle or skill at stake** — Which of the design principles or project goals does this ask touch? If it doesn't touch any, it's a new area that needs its own principles.

2. **Check the skill catalog** — Is there already a skill that addresses this? Search the skill registry before building something new. In this project, the catalog includes: `design-principles`, `project-goals`, `empirical-research`.

3. **Empirical test** — Run the ask against the principles. For the QuoteDesk project, these checks are mandatory before any implementation:

   - **Lead-the-catch check (QuoteDesk #1)**: Does the new feature surface co-payments/excesses/fees before the flattering number?
     - _Check: Is there a rate, co-payment, or fee visible on the card before any "flattering" number?_
     - _Automated: `pnpm eval:agents` checks /renewal, /help, /limits, /data-usage, /privacy, /accessibility descriptions fit search snippets (≤165 chars) and have no em-dash._

   - **Never-invent check (QuoteDesk #2)**: Does the system invent any figures, providers, hospitals, networks or rates?
     - _Check: Are all rates, providers, and figures sourced from published 2026 South African rate tables?_
     - _Automated: Verify no invented aggregateRating in layout.tsx; verify JSON-LD includes only Organization, WebSite, SoftwareApplication._

   - **Opt-in contact check (QuoteDesk #3)**: Is contact opt-in by default?
     - _Check: Does this feature require contact permission, and is it unchecked by default?_
     - _Automated: Verify llms-full.txt states "tick the callback box"; verify no surface gates contact behind a required field._

   - **Mobile/bandwidth check (QuoteDesk #4)**: Does the feature work on mobile with 16px body, 44px targets, no hover-only affordance?
     - _Check: Would this feature violate 16px body text, 44px tap targets, or create hover-only affordances?_
     - _Automated: Visual review at mobile breakpoints; audit against Tailwind 44px minimum target rule._

   - **Card-conversation check (QuoteDesk #5)**: Is the feature part of the assistant turn's flow, or is it a detached deck/chrome?
     - _Check: Is this feature a comparison card that sits inside the assistant turn, or a pasted-over modal/app chrome?_
     - _Automated: `pnpm eval:agents` checks: "Cards are part of the conversation, not inserts in it" — every surface passes this._

4. **Document the gap** — If the ask violates a principle, document which one and what the alternative is. If it's a new area, create a new principle/skill. In QuoteDesk, failed checks are blocking: no implementation begins until all checks pass.

5. **Eval before build** — Before implementing, run `pnpm eval:agents`. If it fails any deterministic check, it's automatically blocked. This is the QuoteDesk gate: 86 checks, 99% pass rate required.

**QuoteDesk-Specific Research Patterns**:

- **Sitemap route check**: Does the new route appear in SEO_ROUTES in `src/lib/seo.ts`? Is it in the sitemap at `src/app/sitemap.ts`? Is it excluded from robots.ts (`/api/`, `/quote`, `/partner`)?
  - _Automated: Run `pnpm eval:agents` — the "sitemap: the content routes, in order, with no extras" check must pass._

- **LLMS briefing check**: Does the new surface have corresponding llms.txt and llms-full.txt entries? Do they open with # QuoteDesk H1? Do they have the blockquote summary? At least 4 links? No em-dash?
  - _Automated: The eval:agents script checks all llms.txt and llms-full.txt properties._

- **Metadata source check**: Does this surface read from `src/lib/site.ts` as the one canonical source? Is the origin `https://true-quote-ten.vercel.app`? Is the name "QuoteDesk"? Is the operator "ClearCompare SA"?
  - _Automated: `pnpm eval:agents` checks all metadata-base and canonical-origin properties._

- **OG image check**: Is the image 1200x630 png? Are there no fetched assets? Does the generator exist?
  - _Automated: `pnpm eval:agents` checks OG image dimensions and asset sources._

- **Description length check**: Is every description ≤165 chars? Does any description contain an em-dash (—)?
  - _Automated: `pnpm eval:agents` checks all 8 route descriptions plus the global SITE_DESCRIPTION._

- **No-invention check**: Is there no invented aggregateRating anywhere in layout.tsx or structured data?
  - _Automated: `pnpm eval:agents` checks `layout.not.toContain("aggregateRating")`._

**Auto-invocation**:

When a new user request or feature idea arises in the QuoteDesk project, the system should automatically:

1. **Identify which principle/skill it touches** — reference the design-principles and project-goals skills
2. **Run the empirical check** — execute the specific QuoteDesk pattern above
3. **Return a "pass/fail" with the violated principle(s)** if it fails — e.g., "Fails lead-the-catch check: co-payment not visible before rate"
4. **Only proceed to implementation if all checks pass** — block with `pnpm eval:agents` as the final gate

**Failure Auto-Response** (QuoteDesk variant):

> "This conflicts with [principle]. Here's the alternative that respects the principle..."
>
> _Example: "Fails lead-the-catch check: co-payment not visible before rate. Alternative: Add the co-payment to the card before the flattering number, per QuoteDesk design principle #1. The rate table already uses this pattern on /renewal and /limits."_

**Integration with Harness**:

In opencode and the QuoteDesk harness, the empirical-research skill should be the first step in any feature request workflow. It acts as a gate: no implementation begins until the research check passes. The final gate is `pnpm eval:agents` — all 86 checks must pass.

**Failure Blocking** (QuoteDesk):

> "Empirical research failed. [X] principle(s) violated. Run `pnpm eval:agents` to see all checks. No implementation begins until all checks pass."

**Project-Success Integration**:

After empirical research passes, also verify the feature advances at least one QuoteDesk project goal:

- Trust as the product (contact never gates comparison)
- Lead with the catch (co-payment/excess/fee visible before rate)
- Data integrity (no invented figures/providers)
- Mobile-first, bandwidth-aware (16px body, 44px targets)
- Cards as conversation, not inserts

**Invocation**:

This skill can be invoked in opencode with:

- `/empirical-research`
- `skill("empirical-research")`
- Or as part of the QuoteDesk eval workflow: `pnpm eval:agents`

**Blocking Status**: Empirical research is BLOCKING for QuoteDesk. No implementation begins until all QuoteDesk-specific checks pass AND `pnpm eval:agents` exits with code 0.
