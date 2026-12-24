// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { useSettings } from "@/lib/settings";

/**
 * Regression: the settings store's snapshot used to be rebuilt as a fresh
 * object whenever nothing was stored, so useSyncExternalStore saw a new value
 * every render and the app looped (and every consumer hung in tests). A
 * visitor with no saved settings must render once.
 */
function Probe() {
  const { prefs } = useSettings();
  return <output data-testid="reduced">{String(prefs.reducedMotion)}</output>;
}

describe("settings store", () => {
  it("renders once with no stored settings instead of re-rendering forever", () => {
    window.localStorage.clear();
    render(<Probe />);
    expect(screen.getByTestId("reduced").textContent).toBe("false");
  });
});
