import {
  providerBrand,
  providerInitials,
  providerMonogram,
  providerPaletteSlot,
} from "@/lib/provider-brand";

// Re-exported for callers that already read initials from here; the pure
// helpers themselves live in lib/provider-brand so the PDF schedule can
// draw the same tile without importing a component module.
export { providerBrand, providerInitials, providerMonogram, providerPaletteSlot };

export type ProviderTileSize = "sm" | "md" | "lg" | "hero";

const TILE_CLASSES: Record<ProviderTileSize, { box: string; text: string }> = {
  // 36px inline mark (marquee, captions): initials shrink with the tile, so
  // the mark stays a solid coloured squircle instead of crammed 10px text.
  sm: { box: "size-9 rounded-xs", text: "text-[12px]" },
  md: { box: "size-12 rounded-tile", text: "text-[15px]" },
  // Large tiles draw the one-letter monogram at logo scale (see
  // providerMonogram); acronyms stay whole at a step smaller.
  lg: { box: "size-14 rounded-tile", text: "text-[21px]" },
  hero: { box: "size-16 rounded-tile", text: "text-[27px]" },
};

/**
 * A provider's mark in a solid squircle. Drawn from its name — no network
 * request is made and no logo file is fetched, because there are none to
 * load: the tile is decorative, and the provider name is always adjacent as
 * text. Colour comes from the brand table in globals.css (`.provider-tile`),
 * with a hashed palette fallback for names the table does not know.
 */
export function ProviderTile({
  name,
  size = "md",
  className = "",
}: {
  name: string;
  size?: ProviderTileSize;
  className?: string;
}) {
  const brand = providerBrand(name);
  const mark = size === "lg" || size === "hero" ? providerMonogram(name) : providerInitials(name);
  const { box, text } = TILE_CLASSES[size];
  return (
    <span
      aria-hidden
      data-brand={brand ?? undefined}
      data-palette={brand ? undefined : providerPaletteSlot(name)}
      className={`provider-tile squircle grid shrink-0 place-items-center overflow-hidden font-sans font-bold leading-none tracking-[-0.02em] ${box} ${text} ${className}`}
    >
      {mark}
    </span>
  );
}

/**
 * The small inline mark. Kept for the marquee and caption rows; it now draws
 * the same solid squircle as ProviderTile (36px) instead of bare initials,
 * which at 16-20px read as a smudge rather than an icon.
 */
export function ProviderMark({
  name,
  className = "",
  size = "sm",
}: {
  name: string;
  className?: string;
  size?: ProviderTileSize;
}) {
  // Legacy callers passed size-4/size-5 utilities; the tile owns its box
  // size now, so only non-size classes survive.
  const extra = className.replace(/\bsize-\d+\b/g, "").trim();
  return <ProviderTile name={name} size={size} className={extra} />;
}
