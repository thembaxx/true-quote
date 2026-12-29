# /project-goals: Measuring Success of Project and Subsystems

**Purpose**: Clear, measurable success criteria for the overall project and its subsystems. Without these, agents optimize for the wrong things.

**Project-Level Goals**:

1. **Trust as the product** — Contact is never the price of admission. The audience (South Africa, 22-55, from first car loan to family hospital plan) trusts the product, so trust must never be gated by price or admission cost.

2. **Lead with the catch** — Every surface (sitemap, robots, llms.txt, OG metadata) must lead with the catch: co-payments, excesses, fees. Fine print is the product, and it must be visible before the flattering number.

3. **Data integrity** — Never invent figures, providers, hospitals, networks or rates. When data cannot answer, the system must say what is missing and what can still be done.

4. **Mobile-first, bandwidth-aware** — Design for mobile and bandwidth constraints: 16px body minimum, 44px targets, no hover-only affordance, no jargon the rate table does not use, no dead end without a next step.

5. **Cards as conversation, not inserts** — Comparison cards sit inside the assistant turn's flow, rhythm and alignment. They never read as a detached deck or app chrome pasted over the chat.

**Subsystem Goals**:

- **Sitemap/robots**: Every indexable page appears once with the same canonical path its metadata declares. `/quote` redirects to `/` and `/api/*` machine endpoints are excluded.

- **llms.txt/llms-full.txt**: Briefings follow the spec shape, link only real routes, cover grounded facts, and state that shortlisting is not an application. They state the opt-in contact rule.

- **Metadata and structured data**: JSON-LD graph includes Organization, WebSite, SoftwareApplication. No invented aggregateRating. Locale is en_ZA.

- **OG image**: 1200x630 png, no fetched assets, generator exists.

**Success Metrics**:

- All indexable routes have canonical URLs matching their metadata
- No /api/ or /quote or /partner routes in sitemap or robots
- llms.txt opens with # QuoteDesk H1, has blockquote summary, at least 4 links
- All descriptions fit search snippets (≤165 chars), no em-dash
- OG images are 1200x630 png, no fetched assets
- Every surface reads from the one source of truth (src/lib/site.ts)

**Auto-invocation**: When an agent evaluates a feature, UI change, or data presentation, it should first check against these goals. If the change doesn't advance a measurable goal, it's automatically deprioritized. Subsystem checks (sitemap, robots, metadata) should run as pre-flight gates before any change is merged.
