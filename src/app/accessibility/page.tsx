import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { ContactNote } from "@/components/ContactNote";
<<<<<<< HEAD
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("/accessibility");
=======
import { breadcrumbSchema, JsonLd } from "@/components/JsonLd";
import { SITE_LOCALE, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: "Accessibility",
  description: "The accessibility features QuoteDesk supports, and what is still being tested.",
  alternates: { canonical: "/accessibility" },
  openGraph: {
    type: "website",
    locale: SITE_LOCALE,
    siteName: SITE_NAME,
    title: "Accessibility: QuoteDesk",
    description: "The accessibility features QuoteDesk supports, and what is still being tested.",
    url: "/accessibility",
  },
  twitter: {
    card: "summary_large_image",
    title: "Accessibility: QuoteDesk",
    description: "The accessibility features QuoteDesk supports, and what is still being tested.",
  },
};
>>>>>>> 38c9b94e810ea4053f9ffce21f145407b3d28022

export default function AccessibilityPage() {
  return (
    <>
      <JsonLd data={breadcrumbSchema([{ name: "Accessibility", path: "/accessibility" }])} />
      <LegalPage
        title="Accessibility"
        updated="December 2026"
        intro="QuoteDesk is a comparison desk you can use without an account, on a phone, at arm's length. This page lists the accessibility features the desk supports today, in plain language. Where testing is still catching up, it says so."
        toc={[
          { id: "text-size", label: "Text size and zoom" },
          { id: "targets", label: "Tap targets and focus" },
          { id: "keyboard", label: "Keyboard" },
          { id: "motion", label: "Motion" },
          { id: "colour", label: "Colour and contrast" },
          { id: "screen-readers", label: "Screen readers" },
          { id: "still-improving", label: "Still being tested" },
        ]}
      >
        <h2 id="text-size">Text size and zoom</h2>
        <ul>
          <li>
            Reading text starts at 17px. The catch on every comparison card is set at 16px in full
            ink colour, never muted and never hidden behind a tap.
          </li>
          <li>
            All sizes scale with your browser and system font settings, and the desk stays usable at
            200% zoom and at a 320px wide viewport. Nothing scrolls sideways except the card deck
            and the comparison table, both with a visible way through.
          </li>
          <li>Inputs are at least 16px, so phones do not zoom in and jump when you tap a field.</li>
        </ul>

        <h2 id="targets">Tap targets and focus</h2>
        <ul>
          <li>
            Every interactive target is at least 44 by 44 pixels; primary actions are 48 pixels
            tall.
          </li>
          <li>
            Focus is always visible as a clear outline and is never removed. When a sheet closes,
            focus returns to the control that opened it.
          </li>
        </ul>

        <h2 id="keyboard">Keyboard</h2>
        <ul>
          <li>
            You can ask a question, answer the intake card, read the comparison and shortlist a
            quote with the keyboard alone. A skip link jumps straight to the comparison.
          </li>
          <li>
            Sheets trap focus while open and close with Escape. In the intake card, Enter advances
            to the next question.
          </li>
          <li>
            The comparison table is a real table with column headers, and arrow keys move between
            its rows.
          </li>
        </ul>

        <h2 id="motion">Motion</h2>
        <ul>
          <li>
            Your reduced-motion setting is honoured everywhere: movement becomes a short fade, and
            nothing loops or bounces while you read results.
          </li>
          <li>
            Numbers change only when a value actually changes, and settle quickly; intermediate
            figures are never shown.
          </li>
        </ul>

        <h2 id="colour">Colour and contrast</h2>
        <ul>
          <li>
            Every text colour pair is checked against WCAG contrast thresholds in both light and
            dark themes, and the check runs with the rest of the build.
          </li>
          <li>
            The desk follows your system appearance by default, and respects increased-contrast and
            forced-colour settings.
          </li>
          <li>
            Status is never colour alone: the catch, the matched receipt and blocked actions all
            carry an icon and words.
          </li>
        </ul>

        <h2 id="screen-readers">Screen readers</h2>
        <ul>
          <li>
            Pages use landmarks, one main heading per page and South African English (
            <code>en-ZA</code>). Each card reads in decision order: provider and plan, price, the
            catch, then the action.
          </li>
          <li>
            Working, matched and annual-summary states are announced through polite live regions,
            throttled to state changes rather than every streamed token.
          </li>
          <li>
            Animated figures expose their settled value as plain text, so a rolled number is read
            once, whole.
          </li>
        </ul>

        <h2 id="still-improving">Still being tested</h2>
        <p>
          Automated checks and keyboard passes cover the desk today, including a browser audit of
          landmarks, accessible names, catch-before-price reading order and focus visibility (12
          checks, run against the production build). Full screen-reader narration testing (VoiceOver
          and TalkBack over a complete question-to-shortlist run) is still in progress, and this
          page will be updated as that testing lands. If something blocks your assistive technology,
          please tell us: <ContactNote variant="help" />
        </p>
      </LegalPage>
    </>
  );
}
