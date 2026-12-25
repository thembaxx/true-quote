// @vitest-environment jsdom
// Reading preferences persist in localStorage across a remount (not only for
// the tab), and the entry freshness line reports the dated tables without
// inventing a date.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ReadingPreferences } from "@/components/ReadingPreferences";
import { datasetFreshnessLine } from "@/lib/dataset-scope";

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(navigator, "connection");
});

describe("reading preferences persistence", () => {
  it("writes language and contrast to localStorage and restores both", () => {
    const first = render(<ReadingPreferences />);
    fireEvent.click(screen.getByRole("button", { name: "Writing language" }));
    fireEvent.click(screen.getByRole("option", { name: "Afrikaans" }));
    expect(localStorage.getItem("truequote:reading")).toContain("af-ZA/full/");
    const contrast = screen.getByLabelText(/Stronger contrast/) as HTMLInputElement;
    fireEvent.click(contrast);
    expect(localStorage.getItem("truequote:reading")).toContain("/high");
    first.unmount();
    render(<ReadingPreferences />);
    expect(screen.getByRole("button", { name: "Writing language" }).textContent).toContain(
      "Afrikaans",
    );
    expect(
      screen.getByRole("switch", { name: /Stronger contrast/ }).getAttribute("aria-checked"),
    ).toBe("true");
  });

  it("turns lite mode on when the browser reports data saver", () => {
    Object.defineProperty(navigator, "connection", {
      value: {
        saveData: true,
        addEventListener() {},
        removeEventListener() {},
      },
      configurable: true,
    });
    render(<ReadingPreferences />);
    expect(
      screen
        .getByRole("switch", { name: /Save data and reduce motion/ })
        .getAttribute("aria-checked"),
    ).toBe("true");
  });
});

describe("datasetFreshnessLine", () => {
  it("names the dated medical cards and indicative review month", () => {
    const line = datasetFreshnessLine(new Date("2026-12-17T00:00:00Z"));
    expect(line).toContain("Medical scheme cards effective 1 Jan 2027");
    expect(line).toContain("insurance and credit indicative datasets reviewed 1 Dec 2026");
  });

  it("says a stale table is paused rather than quoting its date", () => {
    const line = datasetFreshnessLine(new Date("2028-02-01T00:00:00Z"));
    expect(line).toMatch(/past its review date/i);
    expect(line).toMatch(/paused/i);
    expect(line).not.toMatch(/\d/);
  });
});
