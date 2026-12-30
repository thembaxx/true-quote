import { useState } from "react";
import { motion } from "motion/react";
import {
  providerBrand,
  providerInitials,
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
 * The breathing room lives on the image, not the tile: padding on the img
 * shrinks the object-contain box symmetrically inside the same fixed square
 * the monogram uses, so logo and monogram tiles occupy identical space.
 */
const LOGO_IMG_PADDING: Record<ProviderTileSize, string> = {
  sm: "p-1",
  md: "p-1.5",
  lg: "p-2",
  hero: "p-2.5",
};

const TILE_CLASSES: Record<ProviderTileSize, { box: string; text: string }> = {
  // 36px inline mark (marquee, captions): initials shrink with the tile, so
  // the mark stays a solid coloured tile instead of crammed 10px text.
  // Every size shares the tile token: 8px fallback, squircle where supported.
  sm: { box: "size-9 rounded-tile", text: "text-[13px]" },
  md: { box: "size-12 rounded-tile", text: "text-[15px]" },
  // Large tiles draw the one-letter monogram at logo scale (see
  // providerMonogram); acronyms stay whole at a step smaller.
  lg: { box: "size-14 rounded-tile", text: "text-[21px]" },
  hero: { box: "size-16 rounded-tile", text: "text-[27px]" },
};

/**
 * A provider's mark in a square tile. Where a cached 1:1 logo asset was
 * sourced with confidence (see PROVIDER_LOGO_PATHS in lib/provider-brand), the
 * tile draws it on white in the same fixed box the monogram uses; otherwise
 * it draws initials in the brand colour. Either way the mark is decorative,
 * comes from our own cache (no third-party fetch), and the provider name is
 * always adjacent as text. `layoutId` lets a card tile morph into the
 * detail drawer's hero tile (Phase 10).
 */
export function ProviderTile({
  name,
  size = "md",
  className = "",
  layoutId,
  eager = false,
}: {
  name: string;
  size?: ProviderTileSize;
  className?: string;
  layoutId?: string;
  /**
   * Above-the-fold tiles (the entry marquee) load eagerly: a lazy logo in
   * a transform-animated overflow-hidden strip stays blank until it
   * scrolls into the window, then pops in. Card tiles keep lazy loading.
   */
  eager?: boolean;
}) {
  const brand = providerBrand(name);
  const logo = providerLogoPath(name);
  const { box, text } = TILE_CLASSES[size];
  // A logo that fails to load (missing asset, refused fetch) must never
  // leave a blank or broken tile: fall back to the monogram, which is
  // drawn locally and cannot fail. Keyed by logo path so a new provider
  // rendered in the same slot tries its own logo instead of staying stuck.
  const [failedLogo, setFailedLogo] = useState<string | null>(null);

  if (logo && failedLogo !== logo) {
    return (
      <motion.span
        aria-hidden
        data-brand={brand ?? undefined}
        layoutId={layoutId}
        className={`provider-logo-tile grid shrink-0 place-items-center overflow-hidden border border-line/60 ${box} ${className}`}
      >
        {/* oxlint-disable-next-line next/no-img-element -- local brand assets are pre-sized SVGs/small WebP/PNG; next/image would not optimize the SVGs and adds a loader for no gain */}
        <img
          key={logo}
          src={logo}
          alt=""
          draggable={false}
          loading={eager ? "eager" : "lazy"}
          fetchPriority={eager ? "high" : undefined}
          decoding="async"
          onError={() => setFailedLogo(logo)}
          className={`h-full w-full object-contain ${LOGO_IMG_PADDING[size]}`}
        />
      </motion.span>
    );
  }

  const mark = providerMonogram(name);
  return (
    <motion.span
      aria-hidden
      data-brand={brand ?? undefined}
      data-palette={brand ? undefined : providerPaletteSlot(name)}
      layoutId={layoutId}
      className={`provider-tile grid shrink-0 place-items-center overflow-hidden font-sans font-semibold leading-none tracking-[-0.02em] ${box} ${text} ${className}`}
    >
      {mark}
    </motion.span>
  );
}
