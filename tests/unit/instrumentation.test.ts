import { afterEach, describe, expect, it, vi } from "vitest";

const startRetention = vi.fn();
vi.mock("@/lib/runs", () => ({ startRetention }));

const { register } = await import("@/instrumentation");

afterEach(() => {
  vi.unstubAllEnvs();
  startRetention.mockClear();
});

describe("server instrumentation", () => {
  it("starts journal retention on the Node runtime, not the edge runtime", async () => {
    vi.stubEnv("NEXT_RUNTIME", "edge");
    await register();
    expect(startRetention).not.toHaveBeenCalled();

    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    await register();
    expect(startRetention).toHaveBeenCalledTimes(1);
  });
});
