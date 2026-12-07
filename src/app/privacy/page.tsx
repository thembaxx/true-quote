import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What True Quote collects, where it is kept, and the choices you have.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="December 2026"
      intro="True Quote compares South African medical aid, cover and loans. This page says what the quote desk collects, where it is kept, and what you can do about it. You can compare without an account, without a phone number and without giving us your contact details."
    >
      <h2>What you share</h2>
      <ul>
        <li>The question you type on the entry screen.</li>
        <li>
          Details you choose to enter in the intake card, such as age, province, household,
          dependants, income and what you need cover for. You can decline the intake: you still get
          a general answer, it just cannot be priced.
        </li>
        <li>Quotes you save while comparing.</li>
        <li>
          Contact details only when you tick the callback box. It is unchecked by default, and
          nothing is sent to a provider unless you ask.
        </li>
      </ul>

      <h2>What we do not ask for</h2>
      <p>
        No account, no phone number to compare, and no ID number, bank details or medical records.
        Contact is never the price of admission.
      </p>

      <h2>Where it is kept</h2>
      <ul>
        <li>
          <strong>In this tab.</strong> The comparison id, the conversation and your intake draft
          live in session storage. Closing the tab ends them.
        </li>
        <li>
          <strong>On this device.</strong> Saved quotes and your light or dark choice live in local
          storage until you clear them.
        </li>
        <li>
          <strong>On our server.</strong> A finished turn is recorded with the rate-table rows it
          used, so a locked quote can still be checked later, and the stream is journalled so a
          reload can reconnect. Records are keyed to a random id from your tab, not to your name.
          Income figures are redacted before a turn is written to the replay log.
        </li>
      </ul>
      <p>
        The <Link href="/data-usage">Data Usage</Link> page follows one question from the model to
        the rate tables, with the same storage periods.
      </p>

      <h2>Who else sees it</h2>
      <ul>
        <li>
          The AI model provider, Google, receives your question and the details in it so it can
          arrange the comparison. Prices come from True Quote&apos;s own rate tables, not the model.
        </li>
        <li>
          A provider receives your callback details only when you request a callback, and only to
          make that call.
        </li>
        <li>There are no advertising or analytics trackers on the quote desk.</li>
      </ul>

      <h2>Your choices</h2>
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

      <h2>Your rights</h2>
      <p>
        South Africa&apos;s Protection of Personal Information Act (POPIA) gives you the right to
        know what personal information is held about you, and to ask for it to be corrected or
        deleted. Because there is no account, a stored turn is identified by the comparison id kept
        in this tab (the <code>truequote.chat</code> entry in session storage). Quote that id when
        you make a request through the contact details provided with your quote.
      </p>

      <h2>Changes</h2>
      <p>
        This policy describes the current build. When the desk starts keeping something new, this
        page is updated first, not after.
      </p>
    </LegalPage>
  );
}
