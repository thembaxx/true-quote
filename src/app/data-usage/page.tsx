import type { Metadata } from "next";
import Link from "next/link";
// Server component: Phosphor's ssr entry (the main entry's createContext is client-only).
import { ArrowRight, Check } from "@phosphor-icons/react/ssr";
import { LegalPage } from "@/components/LegalPage";
<<<<<<< HEAD
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("/data-usage");
=======
import { breadcrumbSchema, JsonLd } from "@/components/JsonLd";
import { SITE_LOCALE, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: "Data Usage",
  description: "How QuoteDesk uses your question and details to build a checked comparison.",
  alternates: { canonical: "/data-usage" },
  openGraph: {
    type: "website",
    locale: SITE_LOCALE,
    siteName: SITE_NAME,
    title: "Data Usage: QuoteDesk",
    description: "How QuoteDesk uses your question and details to build a checked comparison.",
    url: "/data-usage",
  },
  twitter: {
    card: "summary_large_image",
    title: "Data Usage: QuoteDesk",
    description: "How QuoteDesk uses your question and details to build a checked comparison.",
  },
};
>>>>>>> 38c9b94e810ea4053f9ffce21f145407b3d28022

/**
 * Miniature card anatomies for the check trio below. Decorative only
 * (aria-hidden): bars and labels sketch the shell a real card uses, and
 * carry no figures, so nothing here can read as a quote.
 */
function CheckGraphic() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-2 rounded-row bg-inset p-4">
      <div className="h-2.5 w-3/4 rounded-mini bg-line-strong" />
      <div className="h-2.5 w-1/2 rounded-mini bg-line-strong" />
      <span className="mt-1 inline-flex w-fit items-center gap-1.5 rounded-mini bg-verify-soft px-2.5 py-1 text-caption font-semibold text-verify">
        <Check aria-hidden className="size-3.5" weight="bold" />
        Matched to source
      </span>
    </div>
  );
}

function CatchGraphic() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-2.5 rounded-row bg-inset p-4">
      <div className="flex items-center gap-3">
        <span className="w-24 shrink-0 text-caption font-semibold text-ink-muted">Co-payment</span>
        <span className="h-2.5 flex-1 rounded-mini bg-line">
          <span className="block h-full w-2/3 rounded-mini bg-warn/60" />
        </span>
      </div>
      <div className="flex items-center gap-3">
        <span className="w-24 shrink-0 text-caption font-semibold text-ink-muted">Excess</span>
        <span className="h-2.5 flex-1 rounded-mini bg-line">
          <span className="block h-full w-1/2 rounded-mini bg-warn/60" />
        </span>
      </div>
      <div className="flex items-center gap-3">
        <span className="w-24 shrink-0 text-caption font-semibold text-ink-muted">Premium</span>
        <span className="h-2.5 flex-1 rounded-mini bg-line">
          <span className="block h-full w-1/3 rounded-mini bg-accent-fill" />
        </span>
      </div>
    </div>
  );
}

function SourceGraphic() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-2.5 rounded-row bg-inset p-4">
      <div className="flex items-center gap-3">
        <span className="w-28 shrink-0 text-caption font-semibold text-ink-muted">
          Published card
        </span>
        <span className="h-2.5 flex-1 rounded-mini bg-line">
          <span className="block h-full w-3/5 rounded-mini bg-accent-fill" />
        </span>
      </div>
      <div className="flex items-center gap-3">
        <span className="w-28 shrink-0 text-caption font-semibold text-ink-muted">
          Indicative set
        </span>
        <span className="h-2.5 flex-1 rounded-mini bg-line">
          <span className="block h-full w-2/5 rounded-mini bg-line-strong" />
        </span>
      </div>
      <span className="mt-1 inline-flex w-fit rounded-mini bg-accent-soft px-2.5 py-1 text-caption font-semibold text-accent">
        Labelled on the card
      </span>
    </div>
  );
}

export default function DataUsagePage() {
  return (
    <>
      <JsonLd data={breadcrumbSchema([{ name: "Data Usage", path: "/data-usage" }])} />
      <LegalPage
        title="Data Usage"
        updated="December 2026"
        intro="This page follows one question from the moment you type it to the quote you see: what the AI model does with it, what QuoteDesk computes itself, and how long each copy lasts."
        toc={[
          { id: "defined-terms", label: "Defined terms" },
          { id: "how-a-comparison-is-made", label: "How a comparison is made" },
          { id: "what-is-stored-and-for-how-long", label: "What is stored, and for how long" },
          { id: "what-we-do-not-do", label: "What we do not do" },
          { id: "cookies-and-storage", label: "Cookies and storage" },
          { id: "keeping-it-honest", label: "Keeping it honest" },
        ]}
        terms={[
          {
            term: "Rate table",
            definition:
              "The published medical scheme rate cards and clearly labelled indicative datasets behind every figure on the desk.",
          },
          {
            term: "Replay log",
            definition:
              "The stored record of a finished turn and the rate-table rows it used, kept so a shortlisted quote can be re-checked later. Income figures are redacted before a turn is written to it.",
          },
          {
            term: "Stream journal",
            definition:
              "The record of the model's reply stream for a turn, kept so a reload can reconnect to the same comparison.",
          },
        ]}
      >
        <section aria-labelledby="desk-checks-heading" className="flex flex-col gap-4">
          <h2 id="desk-checks-heading" className="sr-only">
            How the desk checks a comparison
          </h2>
          <p className="text-body text-ink-muted">
            Three checks run on every comparison, before you see a figure.
          </p>

          <article className="flex flex-col gap-4 rounded-sheet border border-line bg-shell p-5">
            <CheckGraphic />
            <h3 className="text-callout font-semibold text-ink">Checked against the rate table</h3>
            <p className="text-body text-ink-muted">
              The model arranges the cards and asks the follow-up questions. It never sets a price.
              Every rand is re-derived from the source datasets, and a figure they cannot back is
              refused before it reaches the screen.
            </p>
            <a
              href="#how-a-comparison-is-made"
              className="group inline-flex min-h-11 items-center gap-2 rounded-mini text-callout font-medium transition-colors duration-short ease-ui active:bg-inset active:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Read how a comparison is made
              <span
                aria-hidden="true"
                className="inline-flex transition-transform duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-0.5"
              >
                <ArrowRight aria-hidden className="size-4" weight="bold" />
              </span>
            </a>
          </article>

          <article className="flex flex-col gap-4 rounded-sheet border border-line bg-shell p-5">
            <CatchGraphic />
            <h3 className="text-callout font-semibold text-ink">The catch leads</h3>
            <p className="text-body text-ink-muted">
              Co-payments, excesses and fees sit at the top of every card, before the monthly
              figure. The flattering number never arrives without the cost attached to it.
            </p>
            <Link
              href="/help"
              className="group inline-flex min-h-11 items-center gap-2 rounded-mini text-callout font-medium transition-colors duration-short ease-ui active:bg-inset active:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              See where the prices come from
              <span
                aria-hidden="true"
                className="inline-flex transition-transform duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-0.5"
              >
                <ArrowRight aria-hidden className="size-4" weight="bold" />
              </span>
            </Link>
          </article>

          <article className="flex flex-col gap-4 rounded-sheet border border-line bg-shell p-5">
            <SourceGraphic />
            <h3 className="text-callout font-semibold text-ink">Traced to a dated source</h3>
            <p className="text-body text-ink-muted">
              Medical figures come from published scheme rate cards. Insurance and credit figures
              are labelled indicative, with the dataset vintage on the card, and the rows it used
              are kept so a shortlisted quote can be re-checked later.
            </p>
            <a
              href="#what-is-stored-and-for-how-long"
              className="group inline-flex min-h-11 items-center gap-2 rounded-mini text-callout font-medium transition-colors duration-short ease-ui active:bg-inset active:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Read what is stored, and for how long
              <span
                aria-hidden="true"
                className="inline-flex transition-transform duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-0.5"
              >
                <ArrowRight aria-hidden className="size-4" weight="bold" />
              </span>
            </a>
          </article>
        </section>

        <h2 id="how-a-comparison-is-made">How a comparison is made</h2>
        <ul>
          <li>
            Your question and the details you entered are sent to the AI model configured on the
            server: Google Gemini normally. If both Google models become unavailable and the
            operator has configured Flovia as a fallback, the same text is sent to Flovia instead,
            which passes it to OpenAI for generation; Flovia keeps generation inputs and outputs for
            up to two years during its alpha, and OpenAI may keep them for up to 30 days for abuse
            monitoring. The model decides which cards to show, which follow-up questions to ask and
            how to read your intent.
          </li>
          <li>
            It does not set prices. Every rand comes from QuoteDesk&apos;s source datasets:
            published medical rate cards, and clearly labelled indicative datasets for insurance and
            credit. A figure the datasets cannot back is refused before it reaches the screen.
          </li>
          <li>
            Your income is used in the affordability math shown to you, and is redacted from the
            replay log that is kept for checking a quote later.
          </li>
        </ul>

        <h2 id="what-is-stored-and-for-how-long">What is stored, and for how long</h2>
        <ul>
          <li>
            <strong>This tab</strong> keeps the conversation, branches, profile snapshots, saved GP
            scenarios and intake drafts in session storage until you close the tab or start a new
            comparison.
          </li>
          <li>
            <strong>Saved comparisons</strong> keep a local copy of the conversation, profile and
            intake answers when you create a branch, keep a GP scenario or save a decision. Saved
            decisions include your choices and private notes. The tab-only setting in Branches
            pauses device saves. You can remove it on the start screen. Starting a new comparison
            leaves the copy on this device.
          </li>
          <li>
            <strong>Comparison reports</strong> are prepared on this device. You choose whether to
            include comparison inputs. Notes, chat history, room links and imported files stay out
            of reports. Delete saved files and clipboard copies separately.
          </li>
          <li>
            <strong>Live partner reviews</strong> share the selected offers, dates, catches, prices
            and votes with anyone who has the link. The host can end and delete the room. Access
            ends after 24 hours. The server removes expired rows on the next room request.
          </li>
          <li>
            <strong>Imported documents</strong> are read locally. Only the amounts you choose go
            into your price filters. Sharing a partner preview or downloading a reminder is
            optional. Copies you keep outside QuoteDesk are under your control.
          </li>
          <li>
            <strong>This device</strong> keeps your saved quotes, your last comparison ask, and
            theme choice in local storage until you clear them.
          </li>
          <li>
            <strong>The server</strong> keeps the finished turn, the rate-table rows it used and the
            stream journal, so a reload can reconnect and a shortlisted quote can be re-checked.
            These are tied to a random comparison id, not to a person, and turn records and stream
            journals are deleted after 30 days.
          </li>
          <li>
            <strong>Callback details</strong> are stored with the decision only when you ask for a
            callback, and go to a provider only for that call.
          </li>
        </ul>
        <p>
          Who can see each item, and the choices you have, are on the{" "}
          <Link href="/privacy">Privacy Policy</Link> page.
        </p>

        <h2 id="what-we-do-not-do">What we do not do</h2>
        <ul>
          <li>We do not sell your personal information.</li>
          <li>
            We do not run advertising or analytics trackers, and build no profile across sites.
          </li>
          <li>
            We do not price a comparison from anything other than the rate tables you can trace.
          </li>
        </ul>

        <h2 id="cookies-and-storage">Cookies and storage</h2>
        <p>
          The desk sets no advertising or analytics cookies. It uses your browser&apos;s session and
          local storage for the items listed above, which stay on your device and are removed when
          you close the tab or clear site data.
        </p>

        <h2 id="keeping-it-honest">Keeping it honest</h2>
        <p>
          Every figure on a card can be traced to a rate-table line, and the same check runs on the
          server before a quote can be shortlisted. If something here does not match what the desk
          does, the behaviour you can see wins, and we want to hear about it through the contact
          details provided with your quote.
        </p>
      </LegalPage>
    </>
  );
}
