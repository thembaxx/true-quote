"use client";

import { useState } from "react";
import Image from "next/image";

/**
 * Every provider in the rate tables, mapped to the domain its logo is read
 * from. Add a row here when a provider joins the data.
 */
const PROVIDER_DOMAIN: Record<string, string> = {
  Bonitas: "bonitas.co.za",
  "Discovery Health": "discovery.co.za",
  "Momentum Health": "momentum.co.za",
  Medihelp: "medihelp.co.za",
  Bestmed: "bestmed.co.za",
  Capitec: "capitecbank.co.za",
  TymeBank: "tymebank.co.za",
  Nedbank: "nedbank.co.za",
  FNB: "fnb.co.za",
  OUTsurance: "outsurance.co.za",
  "King Price": "kingprice.co.za",
  Santam: "santam.co.za",
  Naked: "naked.insure",
};

/**
 * Keyless logo lookup. Swap this one line for a Logo.dev URL with a token
 * (`https://img.logo.dev/${domain}?token=...`) when higher-quality marks matter.
 */
const logoUrl = (domain: string) =>
  `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;

/** Two letters that read as the provider: word initials, or the first two letters. */
function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length > 1) return (words[0][0] + words[1][0]).toUpperCase();
  const word = words[0];
  if (word === word.toUpperCase()) return word.slice(0, 3);
  return word.slice(0, 2).toUpperCase();
}

/**
 * A provider's mark in a squircle. The logo is fetched at runtime; if the
 * request fails the same tile shows the provider's initials instead. The
 * provider name is always adjacent as text, so the mark is decorative.
 */
export function ProviderMark({
  name,
  className = "size-5",
}: {
  name: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const domain = PROVIDER_DOMAIN[name];
  const src = domain ? logoUrl(domain) : null;

  return (
    <span
      aria-hidden
      className={`squircle grid shrink-0 place-items-center overflow-hidden rounded-[8px] border border-line bg-canvas text-ink-muted ${className}`}
    >
      {src && !failed ? (
        <Image
          src={src}
          alt=""
          width={20}
          height={20}
          unoptimized
          onError={() => setFailed(true)}
          className="size-full object-contain p-0.5 grayscale"
        />
      ) : (
        <span className="text-[10px] font-semibold leading-none tracking-[-0.02em]">
          {initials(name)}
        </span>
      )}
    </span>
  );
}
