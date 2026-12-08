import { motion } from "motion/react";
import {
  providerBrand,
  providerInitials,
  providerLogoAspect,
  providerLogoPath,
  providerMonogram,
  providerPaletteSlot,
} from "@/lib/provider-brand";

// Re-exported for callers that already read initials from here; the pure
// helpers themselves live in lib/provider-brand so the PDF schedule can
// draw the same tile without importing a component module.
export { providerBrand, providerInitials, providerMonogram, providerPaletteSlot };

export type ProviderTileSize = "sm" | "md" | "lg" | "hero";

/**
 * Logo lockups keep their own shape: a wide wordmark (Capitec, GoTyme)
 * squeezed into the square monogram box shrank to an illegible sliver on a
 * white tile. The logo box matches the monogram height but hugs the artwork
 * width, capped so a name beside it always keeps room.
 */
const LOGO_CLASSES: Record<ProviderTileSize, string> = {
  sm: "h-9 w-auto max-w-[6.5rem] px-1.5",
  md: "h-12 w-auto max-w-[8rem] px-2",
  lg: "h-14 w-auto max-w-[9.5rem] px-2.5",
  hero: "h-16 w-auto max-w-[11rem] px-3",
};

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
 * A provider's mark in a squircle. Where a real logo asset was sourced with
 * confidence (see PROVIDER_LOGO_PATHS in lib/provider-brand), the tile draws
 * it on white; otherwise it draws initials in the brand colour. Either way
 * the mark is decorative — no third-party fetch, and the provider name is
 * always adjacent as text. `layoutId` lets a card tile morph into the
 * detail drawer's hero tile (Phase 10).
 */
export function ProviderTile({
  name,
  size = "md",
  className = "",
  layoutId,
}: {
  name: string;
  size?: ProviderTileSize;
  className?: string;
  layoutId?: string;
}) {
  const brand = providerBrand(name);
  const logo = providerLogoPath(name);
  const { box, text } = TILE_CLASSES[size];

  if (logo) {
    const aspect = providerLogoAspect(name);
    return (
      <motion.span
        aria-hidden
        data-brand={brand ?? undefined}
        layoutId={layoutId}
        style={aspect ? { aspectRatio: aspect } : undefined}
        className={`provider-logo-tile squircle grid shrink-0 place-items-center overflow-hidden border border-line/60 ${LOGO_CLASSES[size]} ${className}`}
      >
        {/* oxlint-disable-next-line next/no-img-element -- local brand assets are pre-sized SVGs/small PNGs; next/image would not optimize the SVGs and adds a loader for no gain */}
        <img
          src={logo}
          alt=""
          draggable={false}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-contain"
        />
      </motion.span>
    );
  }

  const mark = size === "lg" || size === "hero" ? providerMonogram(name) : providerInitials(name);
  return (
    <motion.span
      aria-hidden
      data-brand={brand ?? undefined}
      data-palette={brand ? undefined : providerPaletteSlot(name)}
      layoutId={layoutId}
      className={`provider-tile squircle grid shrink-0 place-items-center overflow-hidden font-sans font-bold leading-none tracking-[-0.02em] ${box} ${text} ${className}`}
    >
      {mark}
    </motion.span>
  );
}
