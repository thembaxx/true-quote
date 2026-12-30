import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  PROVIDER_PALETTE_RGB,
  PROVIDER_TILE_RGB,
  providerBrand,
  providerPaletteSlot,
  providerTileColors,
  type Rgb,
} from "@/lib/provider-brand";

const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8").replace(
  /\/\*[\s\S]*?\*\//g,
  "",
);

function rule(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`${escaped}\\s*\\{([^}]*)\\}`).exec(css);
  expect(match, `missing CSS rule: ${selector}`).not.toBeNull();
  return match![1];
}

function hex(value: string, property: string): string {
  const match = new RegExp(`(?:^|;)\\s*${property}\\s*:\\s*(#[0-9a-fA-F]{3,8})\\s*;`).exec(value);
  expect(match, `missing ${property} hex in CSS rule`).not.toBeNull();
  const raw = match![1].slice(1).toLowerCase();
  return `#${raw.length === 3 ? [...raw].map((c) => c + c).join("") : raw}`;
}

function hexOf(rgb: Rgb): string {
  return `#${rgb.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

function luminance(rgb: Rgb): number {
  const channels = rgb.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(a: Rgb, b: Rgb): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

describe("provider tile CSS", () => {
  it("mirrors the base tile and every brand colour in provider-brand", () => {
    const base = rule(".provider-tile");
    expect(hex(base, "background-color")).toBe("#334155");
    expect(hex(base, "color")).toBe("#ffffff");

    for (const [brand, colors] of Object.entries(PROVIDER_TILE_RGB)) {
      const block = rule(`.provider-tile[data-brand="${brand}"]`);
      expect(hex(block, "background-color"), brand).toBe(hexOf(colors.bg));
      expect(hex(base, "color"), brand).toBe(hexOf(colors.fg));
    }
  });

  it("mirrors every fallback palette colour in provider-brand", () => {
    const base = rule(".provider-tile");
    PROVIDER_PALETTE_RGB.forEach((colors, slot) => {
      const block = rule(`.provider-tile[data-palette="${slot}"]`);
      expect(hex(block, "background-color"), `palette ${slot}`).toBe(hexOf(colors.bg));
      expect(hex(base, "color"), `palette ${slot}`).toBe(hexOf(colors.fg));
    });
  });

  it("keeps white initials legible on every tile colour", () => {
    const white: Rgb = [255, 255, 255];
    for (const [brand, colors] of Object.entries(PROVIDER_TILE_RGB)) {
      expect(contrast(colors.fg, colors.bg), brand).toBeGreaterThanOrEqual(4.5);
    }
    PROVIDER_PALETTE_RGB.forEach((colors, slot) => {
      expect(contrast(colors.fg, colors.bg), `palette ${slot}`).toBeGreaterThanOrEqual(4.5);
      expect(colors.fg, `palette ${slot}`).toEqual(white);
    });
  });

  it("resolves known brands and falls back to a hashed palette slot", () => {
    expect(providerBrand("Discovery Health")).toBe("discovery");
    expect(providerBrand("Bonitas BonStart Plus")).toBe("bonitas");
    expect(providerBrand("A Very Long Mutual Medical Scheme")).toBeNull();
    const slot = providerPaletteSlot("A Very Long Mutual Medical Scheme");
    expect(providerTileColors("Discovery Health")).toEqual(PROVIDER_TILE_RGB.discovery);
    expect(providerTileColors("A Very Long Mutual Medical Scheme")).toEqual(
      PROVIDER_PALETTE_RGB[slot],
    );
  });
});
