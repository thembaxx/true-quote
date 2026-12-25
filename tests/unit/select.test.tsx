// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { Select } from "@/components/ui/Select";

class TestPointerEvent extends MouseEvent {
  pointerId: number;
  pointerType: string;
  isPrimary: boolean;
  width: number;
  height: number;

  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.pointerId = init.pointerId ?? 1;
    this.pointerType = init.pointerType ?? "mouse";
    this.isPrimary = init.isPrimary ?? true;
    this.width = init.width ?? 1;
    this.height = init.height ?? 1;
  }
}

beforeAll(() => {
  Object.defineProperty(window, "PointerEvent", {
    value: TestPointerEvent,
    writable: true,
    configurable: true,
  });
});

afterEach(() => {
  cleanup();
});

function press(trigger: HTMLElement) {
  fireEvent.pointerDown(trigger, {
    pointerId: 1,
    pointerType: "mouse",
    button: 0,
    isPrimary: true,
    clientX: 10,
    clientY: 10,
  });
}

describe("Select pointer alignment and drag", () => {
  it("opens on mouse press and leaves the menu open after a plain click", () => {
    const onChange = vi.fn();
    render(
      <Select
        label="Province"
        options={["Eastern Cape", "Gauteng", "KwaZulu-Natal"]}
        value={undefined}
        onChange={onChange}
        placeholder="Choose your province"
      />,
    );
    const trigger = screen.getByRole("button", { name: "Province" });
    press(trigger);
    const option = screen.getByRole("option", { name: "Gauteng" });
    fireEvent.pointerUp(option, {
      pointerId: 1,
      pointerType: "mouse",
      button: 0,
      isPrimary: true,
    });

    expect(screen.getByRole("listbox", { name: "Province" })).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("picks an option when the opening press drags to it and releases", async () => {
    const onChange = vi.fn();
    render(
      <Select
        label="Province"
        options={["Eastern Cape", "Gauteng", "KwaZulu-Natal"]}
        value={undefined}
        onChange={onChange}
        placeholder="Choose your province"
      />,
    );
    const trigger = screen.getByRole("button", { name: "Province" });
    press(trigger);
    const option = screen.getByRole("option", { name: "Gauteng" });
    fireEvent.pointerMove(document, {
      pointerId: 1,
      pointerType: "mouse",
      clientX: 40,
      clientY: 80,
    });
    fireEvent.pointerUp(option, {
      pointerId: 1,
      pointerType: "mouse",
      button: 0,
      isPrimary: true,
    });

    expect(onChange).toHaveBeenCalledWith("Gauteng");
    await waitFor(() => {
      expect(screen.queryByRole("listbox", { name: "Province" })).toBeNull();
    });
  });
});
