import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Data Usage",
  description: "How True Quote uses your question and details to build a checked comparison.",
};

export default function DataUsagePage() {
  return (
    <LegalPage
      title="Data Usage"
      updated="December 2026"
      intro="This page follows one question from the moment you type it to the quote you see: what the AI model does with it, what True Quote computes itself, and how long each copy lasts."
    >
      <h2>How a comparison is made</h2>
      <ul>
        <li>
          Your question and the details you entered are sent to the AI model, Google Gemini. It
          decides which cards to show, which follow-up questions to ask and how to read your intent.
        </li>
        <li>
          It does not set prices. Every rand comes from True Quote&apos;s rate tables, and a figure
          the tables cannot back is refused before it reaches the screen.
        </li>
        <li>
          Your income is used in the affordability math shown to you, and is redacted from the
          replay log that is kept for checking a quote later.
        </li>
      </ul>

      <h2>What is stored, and for how long</h2>
      <ul>
        <li>
          <strong>This tab</strong> keeps the conversation and the intake draft in session storage
          until you close the tab or start a new comparison.
        </li>
        <li>
          <strong>This device</strong> keeps your saved quotes and theme choice in local storage
          until you clear them.
        </li>
        <li>
          <strong>The server</strong> keeps the finished turn, the rate-table rows it used and the
          stream journal, so a reload can reconnect and a locked quote can be re-checked. These are
          tied to a random comparison id, not to a person.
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

      <h2>What we do not do</h2>
      <ul>
        <li>We do not sell your personal information.</li>
        <li>We do not run advertising or analytics trackers, and build no profile across sites.</li>
        <li>
          We do not price a comparison from anything other than the rate tables you can trace.
        </li>
      </ul>

      <h2>Cookies and storage</h2>
      <p>
        The desk sets no advertising or analytics cookies. It uses your browser&apos;s session and
        local storage for the items listed above, which stay on your device and are removed when you
        close the tab or clear site data.
      </p>

      <h2>Keeping it honest</h2>
      <p>
        Every figure on a card can be traced to a rate-table line, and the same check runs on the
        server before a quote can be locked. If something here does not match what the desk does,
        the behaviour you can see wins, and we want to hear about it through the contact details
        provided with your quote.
      </p>
    </LegalPage>
  );
}
