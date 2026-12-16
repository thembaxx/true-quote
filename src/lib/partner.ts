import type { SavedQuote } from "./saved-quotes";
import { formatZar } from "./engine/money";

export const priorities = [
  "Lower monthly payment",
  "Lower fees or out-of-pocket costs",
  "Fewer restrictions",
  "More information first",
];
export function partnerBrief(quotes: SavedQuote[], priority: string) {
  return [
    "QuoteDesk · indicative comparison",
    ...quotes.map((q, i) =>
      [
        i + 1 + ". " + q.provider + " · " + q.name,
        q.finePrintCatch || "Full terms missing. Confirm the charges with the provider.",
        formatZar(q.monthlyZar) +
          " a month · saved " +
          new Date(q.savedAt).toLocaleDateString("en-ZA"),
      ].join("\n"),
    ),
    priority ? "My priority is " + priority.toLowerCase() + "." : "",
    "Which option would you choose and why? Please reply with the option number and your priority.",
    ...priorities.map((p) => "• " + p),
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function calendarFile(date: string, now: Date, uid: string) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    throw Error("Invalid date");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//QuoteDesk//Review//EN",
    "BEGIN:VEVENT",
    "UID:" + uid + "@quotedesk",
    "DTSTAMP:" +
      now
        .toISOString()
        .replace(/[-:]/g, "")
        .replace(/\.\d+Z/, "Z"),
    "DTSTART;VALUE=DATE:" + date.replaceAll("-", ""),
    "SUMMARY:Review my saved comparisons",
    "DESCRIPTION:Open QuoteDesk on the device where you saved the quotes.",
    "BEGIN:VALARM",
    "TRIGGER:PT0S",
    "ACTION:DISPLAY",
    "DESCRIPTION:Review saved comparisons",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

export type SharedOffer = Pick<
  SavedQuote,
  "name" | "provider" | "monthlyZar" | "finePrintCatch" | "savedAt"
>;
export type Vote = {
  sequence?: number;
  resolved?: number[];
  approved?: number;
  priority: string;
  pick: number | null;
  reactions?: string[];
  comments?: string[];
  reviewed?: number[];
  proposal?: { id: string; text: string; budget?: number; expenses?: number };
  accepted?: string;
};

export type RoomView = {
  changes?: { by: string; what: string; at: number }[];
  blind?: boolean;
  readOnly?: boolean;
  partnerActive?: boolean;
  offers: SharedOffer[];
  expires: number;
  owner: Vote;
  partner: Vote;
  revision: number;
};
export function sharedOffers(quotes: SavedQuote[]): SharedOffer[] {
  return quotes.map(({ provider, name, monthlyZar, finePrintCatch, savedAt }) => ({
    provider,
    name,
    monthlyZar,
    finePrintCatch,
    savedAt,
  }));
}

export function commonGround(view: RoomView) {
  const { owner, partner } = view;
  const supported = (v: Vote, i: number) => v.pick === i || v.reactions?.[i] === "Interested";
  return view.offers.flatMap((o, i) => {
    if (
      ![owner, partner].every(
        (v) => supported(v, i) && !["Concerned", "Need details"].includes(v.reactions?.[i] ?? ""),
      )
    )
      return [];
    const checked = [owner, partner].every(
      (v) => v.reviewed?.includes(i) && (!v.comments?.[i] || v.resolved?.includes(i)),
    );
    return [{ o, i, checked }];
  });
}
