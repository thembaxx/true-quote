// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { HoldToConfirmButton } from "@/components/ui/HoldToConfirmButton";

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
  vi.useRealTimers();
});

function renderButton(onConfirm = vi.fn()) {
  render(
    <HoldToConfirmButton
      ariaLabel="Hold to delete file"
      idleLabel="Hold to delete"
      holdingLabel="Keep holding…"
      confirmedLabel="Deleting…"
      dialogTitle="Delete file?"
      dialogConfirmLabel="Delete file"
      onConfirm={onConfirm}
    />,
  );
  return {
    onConfirm,
    button: screen.getByRole("button", { name: "Hold to delete file" }),
  };
}

function press(button: HTMLElement, options: Partial<PointerEventInit> = {}) {
  fireEvent.pointerDown(button, {
    pointerId: 1,
    pointerType: "mouse",
    button: 0,
    isPrimary: true,
    clientX: 20,
    clientY: 20,
    width: 1,
    height: 1,
    ...options,
  });
}

describe("HoldToConfirmButton", () => {
  it("stays focusable and inert while pending-disabled", () => {
    const onConfirm = vi.fn();
    render(
      <HoldToConfirmButton
        ariaLabel="Hold to delete file"
        dialogTitle="Delete file?"
        dialogConfirmLabel="Delete file"
        onConfirm={onConfirm}
        disabled
      />,
    );
    const button = screen.getByRole("button", { name: "Hold to delete file" }) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(button.getAttribute("data-disabled")).toBe("true");
    button.focus();
    expect(document.activeElement).toBe(button);
    press(button);
    expect(button.getAttribute("data-state")).toBe("idle");
    fireEvent.keyDown(button, { key: " " });
    expect(button.getAttribute("data-state")).toBe("idle");
    fireEvent.click(button, { detail: 0 });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("confirms only after a continuous 1.2 second hold", async () => {
    vi.useFakeTimers();
    const { button, onConfirm } = renderButton();

    press(button);
    expect(button.getAttribute("data-state")).toBe("holding");
    await act(async () => {
      vi.advanceTimersByTime(1199);
    });
    expect(onConfirm).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(1);
    });
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(button.getAttribute("data-state")).toBe("confirmed");
    expect(screen.getByRole("status").textContent).toBe("Confirmed");
  });

  it("cancels early and announces a hold longer than 300ms", async () => {
    vi.useFakeTimers();
    const { button, onConfirm } = renderButton();

    press(button);
    await act(async () => {
      vi.advanceTimersByTime(600);
    });
    fireEvent.pointerUp(button, {
      pointerId: 1,
      pointerType: "mouse",
      button: 0,
      isPrimary: true,
    });
    expect(button.getAttribute("data-state")).toBe("idle");
    expect(screen.getByRole("status").textContent).toBe("Cancelled");

    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("keeps a brief tap silent", async () => {
    vi.useFakeTimers();
    const { button, onConfirm } = renderButton();

    press(button);
    await act(async () => {
      vi.advanceTimersByTime(100);
    });
    fireEvent.pointerUp(button, {
      pointerId: 1,
      pointerType: "mouse",
      button: 0,
      isPrimary: true,
    });
    expect(button.getAttribute("data-state")).toBe("idle");
    expect(screen.getByRole("status").textContent).toBe("");
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("restarts when a press leaves the button and comes back", async () => {
    vi.useFakeTimers();
    const { button, onConfirm } = renderButton();
    button.getBoundingClientRect = () =>
      ({
        x: 0,
        y: 0,
        left: 0,
        top: 0,
        right: 100,
        bottom: 44,
        width: 100,
        height: 44,
        toJSON: () => ({}),
      }) as DOMRect;

    press(button, { clientX: 50, clientY: 20 });
    await act(async () => {
      vi.advanceTimersByTime(700);
    });
    fireEvent.pointerMove(button, {
      pointerId: 1,
      pointerType: "mouse",
      clientX: 200,
      clientY: 20,
    });
    expect(button.getAttribute("data-state")).toBe("idle");

    await act(async () => {
      vi.advanceTimersByTime(600);
    });
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.pointerMove(button, {
      pointerId: 1,
      pointerType: "mouse",
      clientX: 50,
      clientY: 20,
    });
    await act(async () => {
      vi.advanceTimersByTime(1200);
    });
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("holds from the keyboard and ignores repeated keydown", async () => {
    vi.useFakeTimers();
    const { button, onConfirm } = renderButton();
    button.focus();

    fireEvent.keyDown(button, { key: " " });
    fireEvent.keyDown(button, { key: " ", repeat: true });
    await act(async () => {
      vi.advanceTimersByTime(1200);
    });
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(button.getAttribute("data-state")).toBe("confirmed");
  });

  it("offers a cancel-first dialog for activation clicks without a pointer hold", async () => {
    const onConfirm = vi.fn();
    render(
      <HoldToConfirmButton
        ariaLabel="Hold to delete file"
        dialogTitle="Delete file?"
        dialogConfirmLabel="Delete file"
        onConfirm={onConfirm}
      />,
    );
    const button = screen.getByRole("button", { name: "Hold to delete file" });
    fireEvent.click(button, { detail: 0 });

    const cancel = await screen.findByRole("button", { name: "Cancel" });
    await waitFor(() => expect(document.activeElement).toBe(cancel));
    fireEvent.click(cancel);

    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("accepts the dialog confirmation through the same action", async () => {
    const onConfirm = vi.fn();
    render(
      <HoldToConfirmButton
        ariaLabel="Hold to delete file"
        dialogTitle="Delete file?"
        dialogConfirmLabel="Delete file"
        onConfirm={onConfirm}
      />,
    );
    const button = screen.getByRole("button", { name: "Hold to delete file" });
    fireEvent.click(button, { detail: 0 });
    const confirm = await screen.findByRole("button", { name: "Delete file" });
    fireEvent.click(confirm);

    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(button.getAttribute("data-state")).toBe("confirmed"));
  });
});
