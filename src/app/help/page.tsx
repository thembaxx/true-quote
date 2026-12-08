import type { Metadata } from "next";
import Link from "next/link";
import { FaqAccordion } from "@/components/ui/FaqAccordion";
import { HelpGraphic } from "@/components/ui/HelpGraphic";

export const metadata: Metadata = {
  title: "Help & frequently asked questions",
  description:
    "How True Quote compares, where its prices come from, and what locking a quote does.",
};

/**
 * Help centre (Link support pattern, research doc 08 §3): answer-first
 * teasers that expand in place. Every answer is grounded in the behaviour
 * the desk already states on the Privacy and Data Usage pages.
 */
export default function HelpPage() {
  return (
    <div className="min-h-dvh bg-page text-ink">
      <main className="mx-auto w-full max-w-[52rem] px-5 pb-20 pt-8 sm:px-8 sm:pt-10">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-control text-footnote font-medium text-ink-muted underline-offset-4 transition-colors duration-short hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          ← Back to the quote desk
        </Link>

        <h1 className="mt-6 text-balance font-serif text-title-2 font-normal tracking-[-0.025em] text-ink">
          Help &amp; frequently asked questions
        </h1>
        <p className="mt-6 max-w-[62ch] text-body leading-relaxed text-ink-muted">
          Short answers first, detail on tap. Anything here that does not match what the desk does,
          the behaviour you can see wins — and the contact details provided with your quote are the
          way to reach us.
        </p>

        {/* Agents-card graphic language (research doc 08 §8): halftone dot
          fade with two tilted tiles — CSS only, no image requests. */}
        <HelpGraphic />

        <div className="mt-8">
          <h2 className="sr-only">Frequently asked questions</h2>
          <FaqAccordion
            items={[
              {
                question: "Do I need an account or a phone number to compare?",
                teaser:
                  "No. You can compare without an account, a phone number or contact details.",
                answer: (
                  <p>
                    Contact is never the price of admission. The desk asks only for the details a
                    comparison needs — such as age, province and household — and you can decline the
                    intake questions and still get a general answer, just not a priced one. We never
                    ask for an ID number, bank details or medical records. See the{" "}
                    <Link href="/privacy">Privacy Policy</Link>.
                  </p>
                ),
              },
              {
                question: "Where do the prices come from?",
                teaser:
                  "From True Quote's source datasets. The AI model arranges the cards; it never sets a price.",
                answer: (
                  <p>
                    Every rand on a card matches a line in the dataset behind it — published scheme
                    rate cards for medical aid, clearly labelled indicative datasets elsewhere — and
                    the same match runs on the server before a quote can be shortlisted. A figure
                    the datasets cannot back is refused before it reaches the screen, and quotes
                    from an unmatched turn cannot be shortlisted at all. The{" "}
                    <Link href="/data-usage">Data Usage</Link> page follows one question from the
                    model to the datasets.
                  </p>
                ),
              },
              {
                question: "What does shortlisting a quote do?",
                teaser:
                  "It saves a dated record of the comparison you saw. It is not an application.",
                answer: (
                  <p>
                    Shortlisting stores the comparison with a server-issued reference and the date,
                    and lets you download a PDF schedule. Underwriting and final acceptance still
                    sit with the provider, and credit comparisons still need an affordability
                    assessment — an indicative premium or instalment is not an offer.
                  </p>
                ),
              },
              {
                question: "Will a provider contact me?",
                teaser: "Only if you tick the callback box. It is unchecked by default.",
                answer: (
                  <p>
                    Nothing is sent to a provider unless you ask for a callback. When you do, your
                    contact details are stored with the dated summary and shared with one licensed
                    provider for that one call. Leaving the box unticked means no provider ever
                    receives your details.
                  </p>
                ),
              },
              {
                question: "Where is my information kept?",
                teaser:
                  "In this tab, on this device, and on the server — tied to a random comparison id, not your name.",
                answer: (
                  <p>
                    The conversation and intake draft live in session storage until you close the
                    tab. Saved quotes and your theme stay on this device until you clear them. The
                    server keeps the finished turn and its rate-table rows so a shortlisted quote
                    can be re-checked; income figures are redacted from that record. Periods per
                    item are listed on the <Link href="/data-usage">Data Usage</Link> page.
                  </p>
                ),
              },
              {
                question: "How do I delete my saved quotes?",
                teaser: "Remove them in the compare shelf, or clear site data in your browser.",
                answer: (
                  <p>
                    The remove control sits on each saved quote in the compare shelf. Starting a new
                    comparison clears this tab&apos;s conversation but keeps your shelf; clearing
                    site data in the browser removes the shelf and your theme choice as well.
                  </p>
                ),
              },
              {
                question: "The reply was cut off or looked unverified. What now?",
                teaser: "Nothing cut off can be locked. Ask again and check what follows.",
                answer: (
                  <p>
                    If a reply is interrupted, the desk says so plainly and blocks locking for that
                    turn — an incomplete answer is never presented as a checked quote. Use Compare
                    again to re-run it, and quote the comparison id from this tab (the{" "}
                    <code>truequote.chat</code> entry in session storage) if you need us to look at
                    a stored turn.
                  </p>
                ),
              },
            ]}
          />
        </div>

        <p className="mt-8 text-body leading-relaxed text-ink-muted">
          Still stuck? The{" "}
          <Link
            href="/privacy"
            className="rounded-mini text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Privacy Policy
          </Link>{" "}
          and{" "}
          <Link
            href="/data-usage"
            className="rounded-mini text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Data Usage
          </Link>{" "}
          pages cover what is kept and who sees it; for anything else, use the contact details
          provided with your quote.
        </p>
      </main>
    </div>
  );
}
