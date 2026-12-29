// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Tabs, TabsTab, SegmentedControl, SegmentedControlValue } from "@/components/navigation";
import { BottomSheet, TooltipWithHover } from "@/components/overlays";
import { StaggerChildren } from "@/components/motion";
import { BentoGrid } from "@/components/bento-grid";

afterEach(cleanup);

it("keeps tab state separate from controlled period selection", () => {
  const choose = vi.fn();
  render(
    <>
      <Tabs defaultValue="terms">
        <TabsTab value="terms">Terms</TabsTab>
        <TabsTab value="fees">Fees</TabsTab>
      </Tabs>
      <SegmentedControl value="month" onValueChange={choose}>
        <SegmentedControlValue value="month">Monthly</SegmentedControlValue>
        <SegmentedControlValue value="year">Annual</SegmentedControlValue>
      </SegmentedControl>
    </>,
  );
  fireEvent.click(screen.getByRole("tab", { name: "Fees" }));
  expect(screen.getByRole("tab", { selected: true }).textContent).toBe("Fees");
  fireEvent.click(screen.getByRole("radio", { name: "Annual" }));
  expect(choose).toHaveBeenCalledWith("year");
  expect(screen.getByRole("radio", { checked: true }).textContent).toBe("Monthly");
});

it("only displays an open sheet and passes keyboard focus through to the tooltip", () => {
  const close = vi.fn(),
    focus = vi.fn();
  const sheet = (open: boolean) => (
    <BottomSheet open={open} onClose={close}>
      <TooltipWithHover text="Terms" onHover={focus}>
        <button>Details</button>
      </TooltipWithHover>
    </BottomSheet>
  );
  const { rerender } = render(sheet(false));
  expect(screen.queryByText("Details")).toBeNull();
  rerender(sheet(true));
  screen.getByText("Details").focus();
  expect(focus).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByText("Close"));
  expect(close).toHaveBeenCalledOnce();
});

it("stagger delays follow the supplied interval", () => {
  render(
    <StaggerChildren baseDelay={60}>
      <span>First</span>
      <span>Second</span>
    </StaggerChildren>,
  );
  expect(screen.getByText("Second").parentElement?.style.animationDelay).toBe("60ms");
});

it("renders the default main card only once", () => {
  render(<BentoGrid cards={[{ title: "Summary", subtitle: "Terms" }]} />);
  expect(screen.getAllByText("Summary")).toHaveLength(1);
});
