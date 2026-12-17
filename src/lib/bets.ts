/**
 * Stream C bet flags (plans/037-roadmap-q1-2027, bets 101-103): photo intake,
 * WhatsApp loop and voice intake. Each flag is read from a NEXT_PUBLIC_ variable
 * at build time, so the values are inlined into the client bundle when the app
 * is built. Changes require a rebuild. Voice defaults to enabled when unset.
 * The remaining flags default to off.
 */
export function parseBetFlag(value: string | undefined): boolean {
  return value === "1";
}

export const BET_PHOTO = parseBetFlag(process.env.NEXT_PUBLIC_BET_PHOTO);
export const BET_VOICE = parseBetFlag(process.env.NEXT_PUBLIC_BET_VOICE ?? "1");
export const BET_WHATSAPP = parseBetFlag(process.env.NEXT_PUBLIC_BET_WHATSAPP);
