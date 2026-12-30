/**
 * Provider tile identity, pure and client-safe: the initials a tile draws,
 * the brand-table key it colours from, and the RGB pair behind that colour.
 * The web tile (`.provider-tile` in globals.css) and the PDF schedule tile
 * both read from here — keep the CSS hex values and `PROVIDER_TILE_RGB` in
 * step, in both files, same change.
 */

export type Rgb = [number, number, number];

const WHITE: Rgb = [255, 255, 255];

/**
 * Two letters that read as the provider: word initials, or the first two
 * letters. Short all-caps words are acronyms worth keeping whole (FNB).
 */
export function providerInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length > 1) return (words[0][0] + words[1][0]).toUpperCase();
  const word = words[0];
  if (word.length <= 3 && word === word.toUpperCase()) return word.toUpperCase();
  return word.slice(0, 2).toUpperCase();
}

/**
 * The one-letter monogram a large tile draws (Klarna-style): the first letter
 * of the provider's name, except short acronyms (FNB) which stay whole —
 * they are the mark. Large tiles read as logos at a glance where two small
 * letters read as a label.
 */
export function providerMonogram(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = words[0];
  if (words.length === 1 && first.length <= 3 && first === first.toUpperCase()) {
    return first.toUpperCase();
  }
  return first[0].toUpperCase();
}

/** "Discovery Health" -> "discoveryhealth": the lookup key for the brand table. */
function slugOf(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

/**
 * The brand-table key for a provider name, matched on the full name first
 * and then on its first word (a plan string like "Bonitas BonStart Plus"
 * still tiles as Bonitas). Null for a provider the table does not know.
 */
const BRAND_SLUGS = new Map<string, string>([
  ["bonitas", "bonitas"],
  ["discoveryhealth", "discovery"],
  ["discovery", "discovery"],
  ["momentumhealth", "momentum"],
  ["momentum", "momentum"],
  ["medihelp", "medihelp"],
  ["bestmed", "bestmed"],
  ["ackermans", "ackermans"],
  ["outsurance", "outsurance"],
  ["kingprice", "kingprice"],
  ["santam", "santam"],
  ["naked", "naked"],
  ["capitec", "capitec"],
  ["gotyme", "gotyme"],
  ["nedbank", "nedbank"],
  ["fnb", "fnb"],
  ["absa", "absa"],
  ["standardbank", "standardbank"],
]);

export function providerBrand(name: string): string | null {
  const full = slugOf(name);
  const firstWord = slugOf(name.trim().split(/\s+/)[0] ?? "");
  return BRAND_SLUGS.get(full) ?? BRAND_SLUGS.get(firstWord) ?? null;
}

/** A stable palette slot (0-7) for a provider the brand table does not know. */
export function providerPaletteSlot(name: string): number {
  let hash = 0;
  for (const char of slugOf(name)) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % 8;
}

/** Brand tile colours, mirrored from the `.provider-tile` rules in globals.css. */
export const PROVIDER_TILE_RGB: Record<string, { bg: Rgb; fg: Rgb }> = {
  bonitas: { bg: [0, 117, 95], fg: WHITE },
  discovery: { bg: [0, 30, 65], fg: WHITE },
  momentum: { bg: [0, 56, 118], fg: WHITE },
  medihelp: { bg: [198, 58, 20], fg: WHITE },
  bestmed: { bg: [91, 45, 144], fg: WHITE },
  ackermans: { bg: [0, 122, 61], fg: WHITE },
  outsurance: { bg: [120, 55, 139], fg: WHITE },
  kingprice: { bg: [210, 38, 48], fg: WHITE },
  santam: { bg: [0, 94, 184], fg: WHITE },
  naked: { bg: [17, 17, 17], fg: WHITE },
  capitec: { bg: [0, 114, 188], fg: WHITE },
  gotyme: { bg: [61, 29, 115], fg: WHITE },
  nedbank: { bg: [0, 122, 51], fg: WHITE },
  fnb: { bg: [0, 102, 94], fg: WHITE },
  absa: { bg: [200, 16, 46], fg: WHITE },
  standardbank: { bg: [0, 51, 160], fg: WHITE },
};

/** Fallback palette, mirrored from the `[data-palette]` rules in globals.css. */
export const PROVIDER_PALETTE_RGB: { bg: Rgb; fg: Rgb }[] = [
  { bg: [31, 58, 95], fg: WHITE },
  { bg: [122, 31, 43], fg: WHITE },
  { bg: [138, 90, 0], fg: WHITE },
  { bg: [38, 70, 83], fg: WHITE },
  { bg: [109, 40, 217], fg: WHITE },
  { bg: [154, 52, 18], fg: WHITE },
  { bg: [15, 118, 110], fg: WHITE },
  { bg: [51, 65, 85], fg: WHITE },
];

/**
 * Real logo assets cached in `public/providers/`, all normalized to a 1:1
 * square so the tile keeps the same fixed box and layout as the monogram.
 * Marks were taken from the provider's own website (favicon, app manifest,
 * header SVGs) or, where the website only offered a tiny favicon or wide
 * wordmark, their verified social profile / app icon. A brand without a
 * confident square mark keeps the monogram tile: a wrong-entity logo (a
 * hospital arm or a foreign namesake) is worse than initials. Sources are
 * recorded in docs/research/link-by-stripe/07 (Phase 11).
 */
export const PROVIDER_LOGO_PATHS: Record<string, string> = {
  bonitas: "/providers/bonitas.webp",
  discovery: "/providers/discovery.webp",
  momentum: "/providers/momentum.webp",
  medihelp: "/providers/medihelp.webp",
  bestmed: "/providers/bestmed.webp",
  ackermans: "/providers/ackermans.webp",
  outsurance: "/providers/outsurance.webp",
  kingprice: "/providers/kingprice.webp",
  santam: "/providers/santam.webp",
  naked: "/providers/naked.webp",
  capitec: "/providers/capitec.svg",
  gotyme: "/providers/gotyme.webp",
  nedbank: "/providers/nedbank.svg",
  fnb: "/providers/fnb.svg",
  absa: "/providers/absa.webp",
  standardbank: "/providers/standardbank.webp",
};

/** The logo asset path for a provider name, or null to draw the monogram. */
export function providerLogoPath(name: string): string | null {
  const brand = providerBrand(name);
  return brand ? (PROVIDER_LOGO_PATHS[brand] ?? null) : null;
}

/** The tile colours for a provider name, brand table first, palette second. */
export function providerTileColors(name: string): { bg: Rgb; fg: Rgb } {
  const brand = providerBrand(name);
  if (brand) return PROVIDER_TILE_RGB[brand];
  return PROVIDER_PALETTE_RGB[providerPaletteSlot(name)];
}
