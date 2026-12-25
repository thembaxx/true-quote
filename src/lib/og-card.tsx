import { ImageResponse } from "next/og";
import { BRAND_COLORS, BRAND_MARK_PATH } from "@/lib/brand-mark";
import { SITE_NAME, SITE_OPERATOR } from "@/lib/site";

export const OG_IMAGE_SIZE = { width: 1200, height: 630 } as const;
export const OG_CONTENT_TYPE = "image/png";
export const OG_ALT = "QuoteDesk: ask once, compare side by side";

/**
 * Shared 1200x630 social preview card for OpenGraph and Twitter/X.
 * Drawn purely with inline SVG geometry and local styles (no fetched assets),
 * matching the QuoteDesk porcelain-and-ink identity with the sculptural Q mark
 * and leading with the promise of honest, catch-first comparison.
 */
export function renderSocialCard(): ImageResponse {
  return new ImageResponse(
    <div
      style={{
        height: "100%",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "64px 76px",
        background: BRAND_COLORS.lightGround,
        color: BRAND_COLORS.lightInk,
        fontFamily: "sans-serif",
        position: "relative",
      }}
    >
      {/* Top lockup: sculptural Q mark, wordmark, and operator */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <svg
            width="54"
            height="54"
            viewBox="0 0 100 100"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d={BRAND_MARK_PATH}
              fill={BRAND_COLORS.lightInk}
              fillRule="evenodd"
              clipRule="evenodd"
            />
          </svg>
          <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
            <span style={{ fontSize: 34, fontWeight: 700, letterSpacing: "-0.03em" }}>
              {SITE_NAME}
            </span>
            <span style={{ fontSize: 22, color: BRAND_COLORS.lightMuted }}>·</span>
            <span style={{ fontSize: 22, fontWeight: 500, color: BRAND_COLORS.lightMuted }}>
              {SITE_OPERATOR}
            </span>
          </div>
        </div>
        <div style={{ fontSize: 20, fontWeight: 500, color: BRAND_COLORS.lightMuted }}>
          South Africa · ZAR
        </div>
      </div>

      {/* Main focal headline + value proposition */}
      <div style={{ display: "flex", flexDirection: "column", gap: 24, maxWidth: 960 }}>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            fontSize: 84,
            fontWeight: 700,
            lineHeight: 1.03,
            letterSpacing: "-0.045em",
            color: BRAND_COLORS.lightInk,
          }}
        >
          <span>Ask once.</span>
          <span>Compare side by side.</span>
        </div>
        <div
          style={{
            fontSize: 30,
            fontWeight: 500,
            lineHeight: 1.3,
            color: BRAND_COLORS.lightMuted,
          }}
        >
          Medical aid, car cover and personal loans, with the catch before the price.
        </div>
      </div>

      {/* Bottom hairline rule + grounded trust strip */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderTop: `2px solid ${BRAND_COLORS.lightInk}`,
          paddingTop: 24,
          fontSize: 21,
          fontWeight: 500,
          color: BRAND_COLORS.lightInk,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <span>Indicative rates</span>
          <span style={{ color: BRAND_COLORS.lightMuted }}>·</span>
          <span>Every rand traced to a table</span>
          <span style={{ color: BRAND_COLORS.lightMuted }}>·</span>
          <span>No sign-up</span>
        </div>
        <div
          style={{
            fontSize: 19,
            fontWeight: 600,
            color: BRAND_COLORS.accent,
          }}
        >
          Contact stays optional
        </div>
      </div>
    </div>,
    { ...OG_IMAGE_SIZE },
  );
}
