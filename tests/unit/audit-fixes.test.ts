// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { incomeRedactions, redactText } from "@/lib/redact";
import { SETTINGS_STORAGE_KEY, useSettings } from "@/lib/settings";
import { GET as getOcrAsset } from "@/app/api/ocr/[asset]/route";

describe("audit fixes regressions", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("redacts formatted monthly income amounts with decimals without multiplying by 100", () => {
    const text = "My monthly income is R45 000.50 and monthly income R12,500.00.";
    const secrets = incomeRedactions(text);
    const cleaned = redactText(text, secrets);
    expect(cleaned).not.toContain("45 000.50");
    expect(cleaned).not.toContain("12,500.00");
    expect(secrets).toContain("R45000");
    expect(secrets).toContain("R12500");
  });

  it("redacts bare monthly income amounts with decimals", () => {
    const text = "monthly income 45000.75";
    const secrets = incomeRedactions(text);
    expect(secrets).toContain("45000");
    expect(secrets).toContain("45000.75");
  });

  it("ignores malformed localStorage settings values and resets individual preferences", () => {
    window.localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({
        reducedMotion: "yes",
        largeText: true,
        contactConsentDefault: "always",
      }),
    );

    const { result } = renderHook(() => useSettings());
    expect(result.current.prefs.largeText).toBe(true);
    expect(result.current.prefs.reducedMotion).toBe(false);
    expect(result.current.prefs.contactConsentDefault).toBe(false);

    act(() => {
      result.current.resetPref("largeText");
    });
    expect(result.current.prefs.largeText).toBe(false);
  });

  it("returns 404 for unknown or traversal-like OCR asset names", async () => {
    const unknown = await getOcrAsset(new Request("http://localhost/api/ocr/nope"), {
      params: Promise.resolve({ asset: "nope" }),
    });
    expect(unknown.status).toBe(404);

    const traversal = await getOcrAsset(new Request("http://localhost/api/ocr/../package.json"), {
      params: Promise.resolve({ asset: "../package.json" }),
    });
    expect(traversal.status).toBe(404);
  });
});
