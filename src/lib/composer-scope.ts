import type { UIMessage } from "ai";
import { broadComparison, productsForText, quoteChecks } from "./products";
import { quoteProducts } from "./quote-products";

export interface ComposerScope {
  id: string;
  label: string;
}

function messageText(message: UIMessage): string {
  return message.parts
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("")
    .split("\n\nProfile: ")[0];
}

/**
 * The product category the conversation is about, taken from the most recent
 * user message that names one. Follow-ups without a product name keep the
 * scope; a message that names a different product replaces it.
 */
export function composerScope(history?: readonly UIMessage[]): ComposerScope | null {
  if (!history?.length) return null;
  for (let index = history.length - 1; index >= 0; index -= 1) {
    const message = history[index];
    if (message.role !== "user") continue;
    const text = messageText(message);
    if (!text.trim()) continue;
    const products = productsForText(text);
    if (products.length === 1) return { id: products[0].id, label: products[0].label };
    const checks = quoteChecks(text);
    if (checks.length === 1) {
      const kind = checks[0];
      return { id: kind, label: quoteProducts[kind].label };
    }
    const broad = broadComparison(text);
    if (broad === "medicalPlanType") return { id: broad, label: "Medical aid" };
    if (broad === "creditProduct") return { id: broad, label: "Credit" };
    if (broad === "loanProduct") return { id: broad, label: "Personal loan" };
  }
  return null;
}
