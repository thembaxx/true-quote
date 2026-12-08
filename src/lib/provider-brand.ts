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
  ["outsurance", "outsurance"],
  ["kingprice", "kingprice"],
  ["santam", "santam"],
  ["naked", "naked"],
  ["capitec", "capitec"],
  ["gotyme", "gotyme"],
  ["nedbank", "nedbank"],
  ["fnb", "fnb"],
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
  outsurance: { bg: [206, 14, 45], fg: WHITE },
  kingprice: { bg: [210, 38, 48], fg: WHITE },
  santam: { bg: [0, 94, 184], fg: WHITE },
  naked: { bg: [17, 17, 17], fg: WHITE },
  capitec: { bg: [0, 114, 188], fg: WHITE },
  gotyme: { bg: [61, 29, 115], fg: WHITE },
  nedbank: { bg: [0, 122, 51], fg: WHITE },
  fnb: { bg: [0, 102, 94], fg: WHITE },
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
 * Real logo assets for brands whose mark could be sourced confidently
 * (Wikimedia Commons uploads, visually verified against the provider).
 * Brands without a verified asset keep the monogram tile — a wrong-entity
 * logo (a hospital arm or a foreign namesake) is worse than initials.
 * Sources are recorded in docs/research/link-by-stripe/07 (Phase 10).
 */
export const PROVIDER_LOGO_PATHS: Record<string, string> = {
  capitec: "/providers/capitec.svg",
  fnb: "/providers/fnb.svg",
  gotyme: "/providers/gotyme.png",
  kingprice: "/providers/kingprice.png",
  nedbank: "/providers/nedbank.jpg",
  // OUTsurance is deliberately absent: the only sourced asset was its
  // lime app icon (purple disc, tiny type), which read as a broken tile
  // at every size below hero. Its red monogram tile carries the brand
  // better than an icon squeezed into a logo box.
};

/** The logo asset path for a provider name, or null to draw the monogram. */
export function providerLogoPath(name: string): string | null {
  const brand = providerBrand(name);
  return brand ? (PROVIDER_LOGO_PATHS[brand] ?? null) : null;
}

/**
 * Intrinsic width/height of each sourced logo asset, from the asset itself.
 * The tile sizes from this ratio instead of guessing from the image box: a
 * wide wordmark in a height-only box collapses or crops, which is how the
 * marquee shipped blank Capitec and GoTyme tiles.
 */
export const PROVIDER_LOGO_ASPECT: Record<string, string> = {
  capitec: "300 / 52",
  fnb: "204 / 70",
  gotyme: "960 / 303",
  kingprice: "256 / 159",
  // The Nedbank JPEG is cropped to its mark (220x222 of the original
  // 413x413 canvas was artwork; the rest was white), so the mark fills
  // the tile instead of floating at half size inside it.
  nedbank: "220 / 222",
};

/** The aspect-ratio for a provider's logo tile, or null for the monogram. */
export function providerLogoAspect(name: string): string | null {
  const brand = providerBrand(name);
  return brand ? (PROVIDER_LOGO_ASPECT[brand] ?? null) : null;
}

/** The tile colours for a provider name, brand table first, palette second. */
export function providerTileColors(name: string): { bg: Rgb; fg: Rgb } {
  const brand = providerBrand(name);
  if (brand) return PROVIDER_TILE_RGB[brand];
  return PROVIDER_PALETTE_RGB[providerPaletteSlot(name)];
}
