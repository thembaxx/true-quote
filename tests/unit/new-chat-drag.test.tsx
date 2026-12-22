// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { NewChatDrag } from "@/components/NewChatDrag";

class TestPointerEvent extends MouseEvent {
  pointerId: number;
  pointerType: string;
  isPrimary: boolean;

  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.pointerId = init.pointerId ?? 1;
    this.pointerType = init.pointerType ?? "mouse";
    this.isPrimary = init.isPrimary ?? true;
  }
}

let reduced = false;

beforeAll(() => {
  Object.defineProperty(window, "PointerEvent", {
    value: TestPointerEvent,
    writable: true,
    configurable: true,
  });
  (window as unknown as { matchMedia: unknown }).matchMedia = vi.fn((query) => ({
    matches: reduced && query.includes("prefers-reduced-motion"),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }));
});

afterEach(() => {
  cleanup();
  reduced = false;
  vi.useRealTimers();
});

function renderDrag(onNewChat = vi.fn(), reducedMotion = false) {
  reduced = reducedMotion;
  render(<NewChatDrag onNewChat={onNewChat} />);
  reduced = false;
  return {
    onNewChat,
    button: screen.getByRole("button", { name: "Start a new chat" }),
  };
}

const START_Y = 400;

function press(button: HTMLElement, clientY = START_Y) {
  fireEvent.pointerDown(button, {
    pointerId: 1,
    pointerType: "mouse",
    button: 0,
    isPrimary: true,
    clientX: 100,
    clientY,
    width: 1,
    height: 1,
  });
}

function move(clientY: number) {
  act(() => {
    window.dispatchEvent(
      new TestPointerEvent("pointermove", {
        pointerId: 1,
        pointerType: "mouse",
        clientX: 100,
        clientY,
        bubbles: true,
      }),
    );
  });
}

function release(clientY: number) {
  act(() => {
    window.dispatchEvent(
      new TestPointerEvent("pointerup", {
        pointerId: 1,
        pointerType: "mouse",
        clientX: 100,
        clientY,
        bubbles: true,
      }),
    );
  });
}

function cancel() {
  act(() => {
    window.dispatchEvent(
      new TestPointerEvent("pointercancel", {
        pointerId: 1,
        pointerType: "mouse",
        bubbles: true,
      }),
    );
  });
}

describe("NewChatDrag", () => {
  it("starts at rest with no progress and not pressed", () => {
    const { button } = renderDrag();
    expect(button.getAttribute("aria-valuenow")).toBe("0");
    expect(button.getAttribute("aria-pressed")).toBeNull();
  });

  it("tracks progress while dragging up", () => {
    const { button } = renderDrag();
    press(button);
    move(START_Y - 50);
    expect(button.getAttribute("aria-valuenow")).toBe("50");
    release(START_Y - 50);
  });

  it("commits a new chat when dragged past the threshold", () => {
    const { button, onNewChat } = renderDrag();
    press(button);
    move(START_Y - 110); // past the 100 px threshold
    release(START_Y - 110);
    expect(onNewChat).toHaveBeenCalledTimes(1);
    expect(button.getAttribute("aria-pressed")).toBe("true");
  });

  it("cancels and does not start a chat when released short of the threshold", () => {
    const { button, onNewChat } = renderDrag();
    press(button);
    move(START_Y - 40);
    release(START_Y - 40);
    expect(onNewChat).not.toHaveBeenCalled();
    expect(button.getAttribute("aria-valuenow")).toBe("0");
    expect(button.getAttribute("aria-pressed")).toBeNull();
  });

  it("cancels when dragged up then back down to the origin", () => {
    const { button, onNewChat } = renderDrag();
    press(button);
    move(START_Y - 80); // travel, but...
    move(START_Y); // ...back to the origin before release
    release(START_Y);
    expect(onNewChat).not.toHaveBeenCalled();
    expect(button.getAttribute("aria-valuenow")).toBe("0");
  });

  it("treats a near-stationary release as a tap and starts a new chat", () => {
    const { button, onNewChat } = renderDrag();
    press(button);
    release(START_Y);
    expect(onNewChat).toHaveBeenCalledTimes(1);
  });

  it("cancels on pointer cancel without starting a chat", () => {
    const { button, onNewChat } = renderDrag();
    press(button);
    move(START_Y - 110);
    cancel();
    expect(onNewChat).not.toHaveBeenCalled();
    expect(button.getAttribute("aria-valuenow")).toBe("0");
  });

  it("starts a new chat from the keyboard with Enter", () => {
    const { button, onNewChat } = renderDrag();
    fireEvent.keyDown(button, { key: "Enter" });
    expect(onNewChat).toHaveBeenCalledTimes(1);
  });

  it("starts a new chat from the keyboard with Space", () => {
    const { button, onNewChat } = renderDrag();
    fireEvent.keyDown(button, { key: " " });
    expect(onNewChat).toHaveBeenCalledTimes(1);
  });

  it("still commits on threshold under reduced motion", () => {
    const { button, onNewChat } = renderDrag(vi.fn(), true);
    press(button);
    move(START_Y - 110);
    release(START_Y - 110);
    expect(onNewChat).toHaveBeenCalledTimes(1);
  });
});
