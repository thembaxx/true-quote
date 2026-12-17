// The /limits page is generated from IMPOSSIBLE.md: one reader entry per
// machine row, in file order, with the status the checker enforces and no
// lost prose.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseImpossible } from "@/lib/impossible-page";

describe("parseImpossible", () => {
  const markdown = readFileSync("IMPOSSIBLE.md", "utf8");

  it("projects every machine entry with its status and prose", () => {
    const entries = parseImpossible(markdown);
    expect(entries.length).toBeGreaterThan(0);
    expect(entries.map((entry) => entry.id)).toContain("household-year");
    expect(entries.map((entry) => entry.id)).toContain("network-list");
    for (const entry of entries) {
      expect(entry.title.length).toBeGreaterThan(0);
      expect(["resolved", "blocked"]).toContain(entry.status);
      expect(entry.prose.length).toBeGreaterThan(0);
    }
    const household = entries.find((entry) => entry.id === "household-year");
    expect(household?.status).toBe("resolved");
    expect(household?.prose.join(" ")).toMatch(/planHousehold/);
    const network = entries.find((entry) => entry.id === "network-list");
    expect(network?.status).toBe("blocked");
    expect(network?.prose.join(" ")).toMatch(/licensed network feed/i);
  });

  it("strips markdown markers from prose and ignores an unreadable list", () => {
    const entries = parseImpossible(markdown);
    const all = entries.flatMap((entry) => entry.prose).join(" ");
    expect(all).not.toContain("**");
    expect(all).not.toContain("`");
    expect(parseImpossible("# no list here")).toEqual([]);
    expect(parseImpossible("<!-- impossible-list -->\n```json\n[broken\n```")).toEqual([]);
  });
});
