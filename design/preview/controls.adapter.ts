import type { ConsentLine } from "../../src/components/ui/ContactConsent";
import type { FaqPanelItem } from "../../src/components/ui/FaqPanel";
import type { SelectOption } from "../../src/components/ui/Select";

export function consentLines({
  recipient = "Selected provider",
  contactMethod = "Email",
}: {
  recipient?: string;
  contactMethod?: string;
} = {}): ConsentLine[] {
  return [
    { label: "Share with", value: recipient, emphasis: true },
    { label: "Contact method", value: contactMethod },
  ];
}

export function faqItems({
  question = "Where do the figures come from?",
  answer = "Each figure traces back to a rate table.",
}: {
  question?: string;
  answer?: string;
} = {}): FaqPanelItem[] {
  return [
    { value: "figures", question, answer },
    {
      value: "contact",
      question: "Do I have to share my contact details?",
      answer: "No. You can compare before deciding whether to share your details.",
    },
  ];
}

// SegmentOption<string> accepts these same value/label records.
export function appearanceOptions({
  lightLabel = "Light",
  darkLabel = "Dark",
  systemLabel = "System",
}: {
  lightLabel?: string;
  darkLabel?: string;
  systemLabel?: string;
} = {}): SelectOption[] {
  return [
    { value: "light", label: lightLabel },
    { value: "dark", label: darkLabel },
    { value: "system", label: systemLabel },
  ];
}
