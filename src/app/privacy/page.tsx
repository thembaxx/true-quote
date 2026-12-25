import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { ContactNote } from "@/components/ContactNote";
<<<<<<< HEAD
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("/privacy");
=======
import { breadcrumbSchema, JsonLd } from "@/components/JsonLd";
import { SITE_LOCALE, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What QuoteDesk collects, where it is kept, and the choices you have.",
  alternates: { canonical: "/privacy" },
  openGraph: {
    type: "website",
    locale: SITE_LOCALE,
    siteName: SITE_NAME,
    title: "Privacy Policy: QuoteDesk",
    description: "What QuoteDesk collects, where it is kept, and the choices you have.",
    url: "/privacy",
  },
  twitter: {
    card: "summary_large_image",
    title: "Privacy Policy: QuoteDesk",
    description: "What QuoteDesk collects, where it is kept, and the choices you have.",
  },
};
>>>>>>> 38c9b94e810ea4053f9ffce21f145407b3d28022

export default function PrivacyPage() {
  return (
    <>
      <JsonLd data={breadcrumbSchema([{ name: "Privacy Policy", path: "/privacy" }])} />
      <LegalPage
        title="Privacy Policy"
        updated="December 2026"
        intro="QuoteDesk compares South African medical aid, cover and loans. This page says what the quote desk collects, where it is kept, and what you can do about it. You can compare without an account, without a phone number and without giving us your contact details."
        toc={[
          { id: "defined-terms", label: "Defined terms" },
          { id: "what-you-share", label: "What you share" },
          { id: "what-we-do-not-ask-for", label: "What we do not ask for" },
          { id: "where-it-is-kept", label: "Where it is kept" },
          { id: "who-else-sees-it", label: "Who else sees it" },
          { id: "your-choices", label: "Your choices" },
          { id: "your-rights", label: "Your rights" },
          { id: "changes", label: "Changes" },
        ]}
        terms={[
          {
            term: "The desk",
            definition:
              "QuoteDesk's comparison screens: the entry screen, intake card, comparison cards and shortlist sheet where the work happens.",
          },
          {
            term: "Rate table",
            definition:
              "The published premium and rate tables QuoteDesk prices from. Every figure on a card traces to a rate-table line, and a figure the tables cannot back is refused.",
          },
          {
            term: "Intake card",
            definition:
              "The follow-up questions the desk asks before it can price a comparison, such as age, province, household, dependants and income. Declining it still gets a general answer, just not a priced one.",
          },
          {
            term: "Dated summary",
            definition:
              "The saved record of a comparison (the rate-table rows used, a server-issued reference and the date), kept so the quote can be re-checked later. It records what you saw; it is not an application.",
          },
          {
            term: "Callback",
            definition:
              "Your optional request for one call from a provider. It is off by default, and your contact details are shared only when you ask for it.",
          },
        ]}
      >
        <h2 id="what-you-share">What you share</h2>
        <ul>
          <li>The question you type on the entry screen.</li>
          <li>
            Details you choose to enter in the intake card, such as age, province, household,
            dependants, income and what you need cover for. You can decline the intake: you still
            get a general answer, it just cannot be priced.
          </li>
          <li>Quotes you save while comparing.</li>
          <li>
            Contact details only when you tick the callback box. It is unchecked by default, and
            nothing is sent to a provider unless you ask.
          </li>
        </ul>

        <h2 id="what-we-do-not-ask-for">What we do not ask for</h2>
        <p>
          No account, no phone number to compare, and no ID number, bank details or medical records.
          Contact is never the price of admission.
        </p>

        <h2 id="where-it-is-kept">Where it is kept</h2>
        <ul>
          <li>
            <strong>In this tab.</strong> The comparison id, the conversation, queued questions and
            your intake draft live in session storage. Closing the tab ends the active session.
          </li>
          <li>
            <strong>Saved comparisons.</strong> Creating a branch, keeping a budget or GP scenario
            or saving a decision keeps a copy of your conversation, intake answers, profile and any
            saved decision notes on this device. Anyone using this browser profile can open it.
            Later replies update the copy. Select tab-only storage under Branches on shared devices.
            This leaves previous copies in place. Delete them under Saved comparisons on the start
            screen.
          </li>
          <li>
            <strong>Comparison reports.</strong> Private notes stay in your browser. Reports and
            partner reviews exclude them. Reports omit your comparison inputs by default. Review the
            preview before sharing. Files you download remain outside this app.
          </li>
          <li>
            <strong>Imported files.</strong> Review and masking happen on your device. Saving an
            original under Files on this device stores the full unmasked file in this browser until
            deleted or cleared. Anyone using the same browser profile can open it. Delete individual
            originals under Files on this device. Downloaded copies are separate.
          </li>
          <li>
            <strong>Live reviews.</strong> Starting a room stores the displayed offer names,
            catches, monthly amounts, dates, priorities, picks, recent room activity, reactions,
            recent edit activity, approvals, resolved questions, shared comments, proposals, any
            budget amounts you explicitly include and review acknowledgements on our server. Anyone
            with the invitation link can view the review. View-only rooms disable votes and
            comments. In interactive rooms anyone with the link can change the partner vote. End the
            review to delete it. Access expires after 24 hours and expired records are cleared on
            the next room request.
          </li>
          <li>
            <strong>On this device.</strong> An optional household shortcut stores only the adult
            and child counts. Remove it in Settings under your details. Saved quotes and your light
            or dark choice live in local storage until you clear them.
          </li>
          <li>
            <strong>On our server.</strong> A finished turn is recorded with the rate-table rows it
            used, so a shortlisted quote can still be checked later, and the stream is journalled so
            a reload can reconnect. Records are keyed to a random id from your tab, not to your
            name. Tool inputs are left out of the replay log, and labelled income and birth-date
            figures are masked before a turn is written there.
          </li>
        </ul>
        <p>
          The <Link href="/data-usage">Data Usage</Link> page follows one question from the model to
          the rate tables, with the same storage periods.
        </p>

        <h2 id="who-else-sees-it">Who else sees it</h2>
        <ul>
          <li>
            The AI model provider receives your question and the details in it so it can arrange the
            comparison: Google normally. If both Google models become unavailable and the operator
            has configured Flovia as a fallback, Flovia receives the same text instead and passes it
            to OpenAI; Flovia keeps generation records for up to two years during its alpha. Prices
            come from QuoteDesk&apos;s own rate tables, not the model.
          </li>
          <li>
            Starting a live call sends microphone audio and comparison details to Google Gemini. In
            an existing chat, you can switch off sharing recent messages and comparison inputs
            before starting. These may contain health or financial information. QuoteDesk counts
            session requests and keeps captions and widgets in this chat. If you save the chat on
            this device, they are included. QuoteDesk does not store the audio. End the call or hide
            the tab to disconnect.
          </li>
          <li>
            Voice dictation may send audio to your browser’s speech service. Review the draft before
            sending it. Read aloud uses a local device voice by default. If you opt into cloud
            playback, your selected service (Microsoft Azure, Google Gemini or ElevenLabs) receives
            the text for playback. This can include health and financial details. Previews use a
            sample sentence. QuoteDesk stores monthly character counts per service. Hiding this tab
            clears the cloud selection and stops automatic playback.
          </li>
          <li>
            A provider receives your callback details only when you request a callback, and only to
            make that call.
          </li>
          <li>There are no advertising or analytics trackers on the quote desk.</li>
        </ul>

        <h2 id="your-choices">Your choices</h2>
        <ul>
          <li>
            <strong>New comparison</strong> in the header clears this tab&apos;s conversation and
            starts fresh. Quotes you kept stay on this device until you clear them in the compare
            shelf.
          </li>
          <li>Clearing site data in your browser removes the saved shelf and the theme choice.</li>
          <li>
            Leaving the callback box unticked means no provider ever receives your contact details.
          </li>
        </ul>

        <h2 id="your-rights">Your rights</h2>
        <p>
          South Africa&apos;s Protection of Personal Information Act (POPIA) gives you the right to
          know what personal information is held about you, and to ask for it to be corrected or
          deleted. Because there is no account, a stored turn is identified by the comparison id
          kept in this tab (the <code>truequote.chat</code> entry in session storage).{" "}
          <ContactNote variant="rights" />
        </p>

        <h2 id="changes">Changes</h2>
        <p>
          This policy describes the current build. When the desk starts keeping something new, this
          page is updated first, not after.
        </p>
      </LegalPage>
    </>
  );
}
