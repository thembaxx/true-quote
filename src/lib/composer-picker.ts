import type { UIMessage } from "ai";
import { evidenceFor } from "./focused-evidence";
import type { InlineOffer } from "./inline-result";
import { focusOf } from "./presentation";

/** The slash keys, in the same order as the localized labels in deskCopy.commands. */
const COMPOSER_COMMAND_KEYS = [
  "budget",
  "compare",
  "decide",
  "summary",
  "changes",
  "cheapest",
  "gp",
  "network",
  "scenarios",
  "costs",
  "benefits",
  "switching",
  "risks",
  "inputs",
] as const;

export interface ComposerCommandOption {
  kind: "command";
  id: string;
  key: string;
  label: string;
}

export interface ComposerOfferOption {
  kind: "offer";
  id: string;
  turnId: string;
  offer: InlineOffer;
  number: number;
  label: string;
}

export type ComposerOption = ComposerCommandOption | ComposerOfferOption;

export interface ComposerPicker {
  kind: "command" | "offer";
  query: string;
  /** The draft left behind when the reader presses Escape. */
  dismissText: string;
  /** The text before the @ token, ready to receive the offer reference. */
  offerPrefix: string;
  options: ComposerOption[];
}

function matchesTokens(haystack: string, query: string): boolean {
  const hay = haystack.toLowerCase();
  return query
    .split(/\s+/)
    .filter(Boolean)
    .every((token) => hay.includes(token));
}

function commandRank(key: string, label: string, query: string): number {
  if (!query) return 0;
  const lowerKey = key.toLowerCase();
  const lowerLabel = label.toLowerCase();
  if (lowerKey === query) return 0;
  if (lowerKey.startsWith(query)) return 1;
  if (lowerLabel.startsWith(query)) return 2;
  return 3;
}

/**
 * Builds the inline composer choices from the same rules the old picker used:
 * a slash command is filtered by its key and localized label, while an @ token
 * lists offers from comparable turns. Filtering is token-based and cheap; the
 * exact and prefix matches lead without hiding substring matches.
 */
export function buildComposerPicker(
  text: string,
  history: readonly UIMessage[],
  commandLabels: readonly string[],
  halted?: ReadonlySet<string>,
): ComposerPicker | null {
  const slash = /^\/([^\n]*)$/.exec(text);
  const mention = /(?:^|\s)@([^@\n]*)$/.exec(text);
  if (!slash && !mention) return null;

  const rows = history.flatMap((m) => {
    if (m.role !== "assistant" || focusOf(m) || halted?.has(m.id)) return [];
    const info = evidenceFor(m);
    return info?.comparable ? [{ id: m.id, offers: info.offers }] : [];
  });
  const latest = rows.at(-1);

  if (slash) {
    const query = slash[1].trim().toLowerCase();
    const choices = COMPOSER_COMMAND_KEYS.map((key, index) => ({
      key,
      label: commandLabels[index] ?? key,
    }))
      .filter(
        ({ key }) =>
          (!["gp", "network", "benefits"].includes(key) ||
            latest?.offers[0].category === "medical") &&
          (!["gp", "compare", "decide"].includes(key) || (latest?.offers.length ?? 0) > 1) &&
          (key !== "switching" || latest?.offers[0].category !== "credit") &&
          (key !== "changes" || rows.length > 1),
      )
      .filter(({ key, label }) => matchesTokens(key + " " + label, query))
      .map((item) => ({ ...item, rank: commandRank(item.key, item.label, query) }))
      .sort((a, b) => a.rank - b.rank)
      .map<ComposerOption>(({ key, label }) => ({
        kind: "command",
        id: `command:${key}`,
        key,
        label,
      }));
    return {
      kind: "command",
      query,
      dismissText: "",
      offerPrefix: "",
      options: choices,
    };
  }

  const query = (mention?.[1] ?? "").trim().toLowerCase();
  const atIndex = text.lastIndexOf("@");
  const offerPrefix = text.slice(0, atIndex).trimEnd();
  const dismissText = text.slice(0, atIndex);
  const options: ComposerOption[] = rows.flatMap(({ offers, id }, rowIndex) =>
    offers
      .map((offer, offerIndex) => ({
        offer,
        id,
        rowIndex,
        offerIndex,
        number: rowIndex + 1,
      }))
      .filter(({ offer }) => matchesTokens(`${offer.provider} ${offer.name}`, query))
      .map<ComposerOption>(({ offer, id, number, offerIndex }) => ({
        kind: "offer",
        id: `offer:${id}:${offer.productId}:${offerIndex}`,
        turnId: id,
        offer,
        number,
        label: `#${number} · ${offer.provider} · ${offer.name}`,
      })),
  );
  return {
    kind: "offer",
    query,
    dismissText,
    offerPrefix,
    options,
  };
}
