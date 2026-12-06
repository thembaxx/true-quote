"use client";

import { useId } from "react";
import Image from "next/image";

const SURFACE = "#fffefb";

/** The app mark: a checked receipt on a violet tile. */
export function BrandMark({ className = "size-8" }: { className?: string }) {
  return (
    <Image
      src="/logo-512.png"
      alt=""
      width={32}
      height={32}
      preload
      className={"shrink-0 rounded-[0.55rem] " + className}
    />
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={"font-serif font-semibold tracking-[-0.02em] " + className}>
      True&nbsp;Quote
    </span>
  );
}

export function Brand({ className = "" }: { className?: string }) {
  return (
    <span className={"inline-flex items-center gap-2.5 text-ink " + className}>
      <BrandMark className="size-8" />
      <Wordmark className="text-[1.0625rem]" />
    </span>
  );
}

/**
 * Tru: a soft paper-coloured quote bubble with a cobalt verification seal.
 * Pure SVG so it stays crisp at every size and costs one request fewer.
 */
export function Tru({
  className = "size-24",
  bob = false,
}: {
  className?: string;
  bob?: boolean;
}) {
  const rawId = useId();
  const id = rawId.replace(/:/g, "");
  const body = "M90 17c39.2 0 64 26.4 64 59.6 0 18.4-8.2 33.4-21.4 43.6l5.3 21.9c1.4 5.7-5.1 10.2-9.9 6.7l-20.7-15.3c-5.6 1.1-11.4 1.7-17.3 1.7-39.2 0-64-26.4-64-59.6S50.8 17 90 17Z";
  const bodyFill = "url(#" + id + "-body)";
  const shadeFill = "url(#" + id + "-shade)";
  const sealFill = "url(#" + id + "-seal)";
  const blur = "url(#" + id + "-blur)";

  return (
    <svg
      viewBox="0 0 180 180"
      fill="none"
      aria-hidden
      className={(bob ? "tru-bob " : "") + "shrink-0 overflow-visible " + className}
    >
      <defs>
        <radialGradient
          id={id + "-body"}
          cx="0"
          cy="0"
          r="1"
          gradientTransform="translate(64 48) rotate(52) scale(132)"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#FFFEFA" />
          <stop offset="0.48" stopColor="#FBF5E8" />
          <stop offset="0.82" stopColor="#F0E4CE" />
          <stop offset="1" stopColor="#E4D5BA" />
        </radialGradient>
        <linearGradient id={id + "-shade"} x1="90" y1="96" x2="90" y2="154" gradientUnits="userSpaceOnUse">
          <stop stopColor="#C9B494" stopOpacity="0" />
          <stop offset="1" stopColor="#B8A17C" stopOpacity="0.34" />
        </linearGradient>
        <linearGradient id={id + "-seal"} x1="126" y1="108" x2="154" y2="140" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2E8A5E" />
          <stop offset="1" stopColor="#15533A" />
        </linearGradient>
        <filter id={id + "-blur"} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>

      <ellipse cx="90" cy="146" rx="38" ry="5" fill="#8E7A59" opacity="0.13" filter={blur} />
      <path d={body} fill={bodyFill} />
      <path d={body} fill={shadeFill} />
      <path d={body} stroke="#D8C7AA" strokeOpacity="0.65" strokeWidth="1.2" />
      <ellipse
        cx="64"
        cy="45"
        rx="27"
        ry="15"
        transform="rotate(-22 64 45)"
        fill="#FFFFFF"
        fillOpacity="0.52"
        filter={blur}
      />
      <ellipse cx="61" cy="106" rx="9" ry="5" fill="#E9B996" fillOpacity="0.32" />
      <ellipse cx="119" cy="106" rx="9" ry="5" fill="#E9B996" fillOpacity="0.32" />

      <g className="tru-eyes" fill="#171610">
        <ellipse cx="74" cy="78" rx="5.2" ry="6.6" />
        <ellipse cx="106" cy="78" rx="5.2" ry="6.6" />
        <circle cx="75.8" cy="75.6" r="1.8" fill="#fff" />
        <circle cx="107.8" cy="75.6" r="1.8" fill="#fff" />
      </g>
      <path
        d="M84.5 93c3.4 4.4 8.2 4.4 11.6 0"
        stroke="#1B1A13"
        strokeWidth="3.2"
        strokeLinecap="round"
      />

      <g>
        <circle cx="140" cy="123" r="17" fill={SURFACE} />
        <circle cx="140" cy="123" r="14" fill={sealFill} />
        <path
          d="m133.6 123.2 4.3 4.3 8.6-9"
          stroke="#fff"
          strokeWidth="2.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}
