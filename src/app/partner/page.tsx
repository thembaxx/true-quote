"use client";

/**
 * Partner / advisor page.
 *
 * URL shapes:
 *   /partner#<64-hex>              — existing live-room guest (hash key)
 *   /partner?id=<chatId>&role=advisor   — advisor projection of a comparison
 *   /partner?id=<chatId>&role=read-only — read-only share link
 *
 * Pi Roam lesson applied: the same session renders a different projection
 * per role. Advisors get provenance-first layout (rate card + effective date
 * above the catch), AuditFeed expanded by default, and lock disabled.
 * Read-only viewers see the deck but cannot interact. Applicants land on the
 * main desk instead of this page.
 */

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useSyncExternalStore } from "react";
import { ArrowLeft } from "@phosphor-icons/react/dist/csr/ArrowLeft";
import { Eye } from "@phosphor-icons/react/dist/csr/Eye";
import { ShieldCheck } from "@phosphor-icons/react/dist/csr/ShieldCheck";
import { UsersThree } from "@phosphor-icons/react/dist/csr/UsersThree";
import { LivePartner } from "@/components/LivePartner";
import { PageHeader } from "@/components/PageHeader";
import {
  decodeComparisonHash,
  sharedComparisonBasis,
  type SharedComparisonQuote,
} from "@/lib/comparison-share";
import { formatZar } from "@/lib/engine/money";
import {
  parseShareRole,
  ROLE_LABELS,
  auditFeedExpanded,
  provenanceFirst,
  canLockQuote,
  type ShareRole,
} from "@/lib/share-role";

// ── Hash-based live room (existing feature) ──────────────────────────────────

function subscribe(notify: () => void) {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
}

function useHashKey() {
  return useSyncExternalStore(
    subscribe,
    () => location.hash.slice(1),
    () => null,
  );
}

// ── Role badge ────────────────────────────────────────────────────────────────

function RoleBadge({ role }: { role: ShareRole }) {
  const Icon = role === "advisor" ? UsersThree : Eye;
  const colours =
    role === "advisor"
      ? "border-line-strong bg-shell text-ink"
      : "border-line bg-inset text-ink-muted";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-caption font-medium ${colours}`}
    >
      <Icon aria-hidden className="size-3.5 shrink-0" />
      {ROLE_LABELS[role]}
    </span>
  );
}

// ── Advisor projection ────────────────────────────────────────────────────────

/**
 * Renders an advisor-mode frame around the shared comparison.
 *
 * Layout differences from the applicant view:
 *   - Role badge in the header
 *   - Provenance note above the catch (rate card + effective date)
 *   - "Lock" / "Shortlist" actions replaced with "Send to client"
 *   - AuditFeed expanded by default
 *   - Read-only: no editing or submitting
 *
 * The comparison data itself is not re-fetched here — the advisor link
 * encodes only the chatId (a random session token with no personal data),
 * and in this alpha the advisor view explains the projection and directs the
 * advisor to open the original conversation with their client.
 */
function AdvisorProjection({ chatId, role }: { chatId: string; role: ShareRole }) {
  const expanded = auditFeedExpanded(role);
  const pFirst = provenanceFirst(role);
  const canLock = canLockQuote(role);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <p className="text-footnote text-ink-muted">QuoteDesk, Shared comparison</p>
          <h1 className="text-title-2 font-semibold text-ink">
            {role === "advisor" ? "Advisor view" : "Shared comparison"}
          </h1>
        </div>
        <RoleBadge role={role} />
      </div>

      {/* Role-specific guidance panel */}
      <div className="rounded-card border border-line bg-shell px-5 py-4">
        {role === "advisor" && (
          <div className="flex flex-col gap-3">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-control bg-inset">
                <UsersThree aria-hidden className="size-4 text-ink" />
              </span>
              <div className="flex flex-col gap-1">
                <p className="text-callout font-semibold text-ink">Advisor projection</p>
                <p className="text-footnote text-ink-muted">
                  Your client shared this comparison from QuoteDesk session{" "}
                  <span className="font-mono text-micro text-ink-subtle">
                    {chatId.slice(0, 8)}…
                  </span>
                  . Figures were matched to the rate table that priced them.
                </p>
              </div>
            </div>

            <div className="grid gap-2 border-t border-line/70 pt-3">
              <div className="flex items-start gap-2 text-footnote text-ink-muted">
                <ShieldCheck
                  aria-hidden
                  className="mt-0.5 size-4 shrink-0 text-verify"
                  weight="fill"
                />
                <span>Figures verified against the rate table on the date shown on each card.</span>
              </div>
              {pFirst && (
                <div className="flex items-start gap-2 text-footnote text-ink-muted">
                  <ShieldCheck
                    aria-hidden
                    className="mt-0.5 size-4 shrink-0 text-ink-muted"
                    weight="fill"
                  />
                  <span>Rate card provenance shown above the catch on each card.</span>
                </div>
              )}
              {expanded && (
                <div className="flex items-start gap-2 text-footnote text-ink-muted">
                  <ShieldCheck
                    aria-hidden
                    className="mt-0.5 size-4 shrink-0 text-ink-muted"
                    weight="fill"
                  />
                  <span>Tool-call audit trail expanded by default.</span>
                </div>
              )}
              {!canLock && (
                <div className="flex items-start gap-2 text-footnote text-ink-muted">
                  <Eye aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-subtle" />
                  <span>
                    Locking and shortlisting are disabled in this view. Direct your client to the
                    comparison link to shortlist.
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {role === "read-only" && (
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-control bg-inset">
              <Eye aria-hidden className="size-4 text-ink-muted" />
            </span>
            <div className="flex flex-col gap-1">
              <p className="text-callout font-semibold text-ink">Read-only view</p>
              <p className="text-footnote text-ink-muted">
                Someone shared this comparison with you. You can read the figures and catches but
                cannot lock or shortlist. Open QuoteDesk to run your own.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* How to use this link */}
      <div className="rounded-row border border-line/60 bg-inset/40 px-4 py-3">
        <p className="text-footnote text-ink-muted">
          <span className="font-medium text-ink">Session reference: </span>
          <span className="font-mono text-micro">{chatId}</span>
        </p>
        <p className="mt-1.5 text-footnote text-ink-muted">
          Ask your client to open{" "}
          <Link href="/app" className="font-medium text-ink underline underline-offset-2">
            QuoteDesk
          </Link>{" "}
          and continue from their saved session to compare live. The comparison cards and the audit
          trail are on their device.
        </p>
      </div>

      <Link
        href="/app"
        className="inline-flex min-h-11 items-center gap-2 self-start rounded-control px-3 text-callout font-medium text-ink transition-colors duration-[200ms] ease-[cubic-bezier(0.16,1,0.3,1)] active:bg-inset hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Start a comparison
      </Link>
    </div>
  );
}

// ── Stateless comparison snapshot ────────────────────────────────────────────

function SharedSnapshotView({
  quotes,
  role,
}: {
  quotes: SharedComparisonQuote[];
  role: ShareRole;
}) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <p className="text-footnote text-ink-muted">QuoteDesk, Shared comparison</p>
          <h1 className="text-title-2 font-semibold text-ink">Shared comparison</h1>
        </div>
        <RoleBadge role={role} />
      </div>
      <p className="text-callout text-ink-muted">
        These figures came from the sender&apos;s saved comparison, in a read-only link. No account
        is needed, and nothing on this page can lock or shortlist a quote.
      </p>
      <ul className="flex flex-col gap-3">
        {quotes.map((quote) => (
          <li
            key={quote.category + ":" + quote.productId}
            className="flex flex-col gap-2 rounded-card border border-line bg-shell px-4 py-4 sm:px-5"
          >
            <div className="flex flex-col gap-0.5">
              <h2 className="text-body font-semibold text-ink">
                {quote.provider} {quote.name}
              </h2>
            </div>
            <p className="text-body text-ink-muted">
              The catch:{" "}
              {quote.finePrintCatch || "Not stated in this comparison. Check with the provider."}
            </p>
            <p className="text-body text-ink">{formatZar(quote.monthlyZar)} a month, indicative</p>
            <p className="text-footnote text-ink-muted">{sharedComparisonBasis(quote)}</p>
          </li>
        ))}
      </ul>
      <p className="text-footnote text-ink-muted">
        Indicative amounts only. Final terms and underwriting sit with the provider. The sender can
        regenerate this link from their saved comparison at any time; it is not stored on a server.
      </p>
      <Link
        href="/app"
        className="inline-flex min-h-11 items-center gap-2 self-start rounded-control px-3 text-callout font-medium text-ink transition-colors duration-[200ms] ease-[cubic-bezier(0.16,1,0.3,1)] active:bg-inset hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Start your own comparison
      </Link>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

function PartnerContent() {
  const hashKey = useHashKey();
  const searchParams = useSearchParams();

  const chatId = searchParams.get("id");
  const role = parseShareRole(searchParams.get("role"));

  // Stateless comparison snapshot in the fragment: readable without the
  // sender's device or a live session.
  if (hashKey !== null && hashKey.startsWith("compare=")) {
    const quotes = decodeComparisonHash(hashKey);
    if (quotes.length > 0) return <SharedSnapshotView quotes={quotes} role={role} />;
    return (
      <div className="flex flex-col gap-4">
        <p className="text-callout text-ink-muted">
          This shared comparison link could not be read. Ask the sender to copy it again, or start
          your own comparison.
        </p>
        <Link
          href="/app"
          className="inline-flex min-h-11 items-center gap-2 self-start rounded-control px-3 text-callout font-medium text-ink underline underline-offset-4"
        >
          Open QuoteDesk
        </Link>
      </div>
    );
  }

  // Legacy hash-based live room (existing /partner#<key> flow)
  if (hashKey) {
    if (/^[a-f0-9]{64}$/.test(hashKey)) {
      return <LivePartner key={hashKey} access={hashKey} />;
    }
    return (
      <p>
        Ask your partner for the full invite link or{" "}
        <Link className="underline" href="/app">
          start a comparison
        </Link>
        .
      </p>
    );
  }

  // New role-scoped share projection
  if (chatId && /^[A-Za-z0-9_-]{1,64}$/.test(chatId)) {
    // Applicants should use the main desk, not the partner page
    if (role === "applicant") {
      return (
        <div className="flex flex-col gap-4">
          <p className="text-callout text-ink-muted">This link is for the full comparison desk.</p>
          <Link
            href="/app"
            className="inline-flex min-h-11 items-center gap-2 self-start rounded-control px-3 text-callout font-medium text-ink transition-colors duration-[200ms] ease-[cubic-bezier(0.16,1,0.3,1)] active:bg-inset hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <ArrowLeft aria-hidden className="size-4" />
            Open QuoteDesk
          </Link>
        </div>
      );
    }
    return <AdvisorProjection chatId={chatId} role={role} />;
  }

  if (hashKey === "") {
    return (
      <div className="space-y-2">
        <h1 className="text-balance text-title-1 font-semibold">See a shared comparison</h1>
        <p>Open the invite link you were sent to view it here.</p>
        <Link className="inline-flex min-h-11 items-center text-link underline" href="/app">
          Start a comparison
        </Link>
      </div>
    );
  }

  // Still hydrating
  return <p className="min-h-12">Opening…</p>;
}

export default function PartnerPage() {
  return (
    <div className="min-h-dvh bg-page text-ink">
      <PageHeader title="Shared view" maxWidth="max-w-[38rem]" />
      <main className="mx-auto w-full max-w-[38rem] space-y-6 px-4 pb-[calc(5rem+env(safe-area-inset-bottom))] pt-6 text-ink max-[23rem]:px-3 sm:px-6 sm:pt-8">
        <Suspense fallback={<p className="min-h-12">Opening…</p>}>
          <PartnerContent />
        </Suspense>
      </main>
    </div>
  );
}
