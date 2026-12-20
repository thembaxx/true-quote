// @vitest-environment jsdom
import { cleanup, renderHook, act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  readLastIntent,
  useLastIntent,
  writeLastIntent,
  type LastIntent,
} from "@/lib/last-intent";

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
});

describe("last intent persistence", () => {
  it("reads and reacts to writes without an effect-driven state update", () => {
    const intent: LastIntent = {
      question: "Compare medical scheme cover",
      category: "medical",
      savedAt: 123,
    };

    const hook = renderHook(() => useLastIntent());
    expect(hook.result.current).toBeNull();

    act(() => writeLastIntent(intent));

    expect(hook.result.current).toEqual(intent);
    expect(readLastIntent()).toEqual(intent);
  });

  it("reacts to cross-tab storage updates", () => {
    const hook = renderHook(() => useLastIntent());
    expect(hook.result.current).toBeNull();
    const intent: LastIntent = {
      question: "Find insurance cover",
      category: "insurance",
      savedAt: 456,
    };

    act(() => {
      localStorage.setItem("tq:last-intent", JSON.stringify(intent));
      window.dispatchEvent(
        new StorageEvent("storage", { key: "tq:last-intent", newValue: JSON.stringify(intent) }),
      );
    });

    expect(hook.result.current).toEqual(intent);
  });
});
