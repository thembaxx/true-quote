import { ImageResponse } from "next/og";
import { OG_IMAGE } from "@/lib/seo";
import { SITE_OPERATOR } from "@/lib/site";

export const alt = OG_IMAGE.alt;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * The shared social card, drawn in the desk's Uber electric blue with no fetched
 * assets: the tagline, the three compared categories, and the honest limits
 * (indicative rates, no sign-up) a shared link should carry.
 */
export default function Image() {
  return new ImageResponse(
    <div
      style={{
        height: "100%",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "80px",
        background: "#203dbb",
        color: "#ffffff",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ fontSize: 28, letterSpacing: "0.18em", opacity: 0.85 }}>
        {`QUOTEDESK, ${SITE_OPERATOR.toUpperCase()}`}
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 28 }}>
        <div style={{ fontSize: 96, fontWeight: 700, lineHeight: 1.05 }}>Ask once.</div>
        <div style={{ fontSize: 96, fontWeight: 700, lineHeight: 1.05 }}>Compare side by side.</div>
      </div>
      <div style={{ fontSize: 34, marginTop: 36, opacity: 0.92 }}>
        Medical aid, Car cover, Personal loans
      </div>
      <div style={{ fontSize: 24, marginTop: 18, opacity: 0.75 }}>
        Indicative rates, with the fine print attached. No sign-up.
      </div>
    </div>,
    { ...size },
  );
}
