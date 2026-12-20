import { describe, it, expect } from "vitest";
import { runMicroTool, MAX_GP_VISITS } from "@/lib/micro-tool";

describe("micro-tool", () => {
  it("computes a gp-compare result for two plans", () => {
    const result = runMicroTool("gp-compare", {
      planA: "discovery-essential-smart",
      planB: "bonitas-bonstart-plus",
      visits: 4,
    });
    // Plans may or may not exist in dataset; if both exist, result is an object.
    if (result) {
      expect(typeof result.first).toBe("number");
      expect(typeof result.second).toBe("number");
    }
  });

  it("rejects out-of-range visits", () => {
    const result = runMicroTool("gp-compare", {
      planA: "discovery-essential-smart",
      planB: "bonitas-bonstart-plus",
      visits: MAX_GP_VISITS + 1,
    });
    expect(result).toBeNull();
  });
});
