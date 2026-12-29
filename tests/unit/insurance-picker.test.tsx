// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ProductPicker } from "@/components/intake/ProductPicker";
import { deriveSteps, composeDetailsMessage, validateStep } from "@/lib/intake";
import { missingRequiredDetails } from "@/lib/requirements";
import { INSURANCE_PRODUCTS } from "@/lib/products";

afterEach(cleanup);

it("shows supported insurance types and filters by everyday names", () => {
  const change = vi.fn();
  render(
    <ProductPicker field="insuranceProduct" value={undefined} onChange={change} invalid={false} />,
  );
  const input = screen.getByRole("combobox");
  expect(screen.getAllByRole("option")).toHaveLength(INSURANCE_PRODUCTS.length + 3);
  fireEvent.change(input, { target: { value: "vehicle" } });
  expect(screen.getByRole("option").textContent).toBe("Car");
  fireEvent.change(input, { target: { value: "travel" } });
  expect(screen.queryByRole("option")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Show all types" }));
  fireEvent.change(input, { target: { value: "gadget" } });
  fireEvent.keyDown(input, { key: "ArrowDown" });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(change).toHaveBeenCalledWith("phone");
  expect(screen.queryByRole("listbox")).toBeNull();
});

it("asks for cover first and keeps the phone flow free of age questions through submission", () => {
  const fields = missingRequiredDetails("insurance");
  expect(fields[0]).toBe("insuranceProduct");
  expect(deriveSteps(fields, { insuranceProduct: "car" })).not.toContain("dateOfBirth");
  expect(deriveSteps(fields, { insuranceProduct: "phone" })).toEqual([
    "insuranceProduct",
    "sumInsured",
  ]);
  expect(validateStep("sumInsured", undefined)?.code).toBe("required");
  const details = composeDetailsMessage({ insuranceProduct: "phone", sumInsured: 12000 });
  expect(missingRequiredDetails(details, ["insurance", details])).toEqual([]);
  expect(missingRequiredDetails("car insurance")).not.toContain("insuranceProduct");
});

it.each([
  ["loanProduct", "bond", "home"],
  ["creditProduct", "payoff", "payoff"],
  ["medicalPlanType", "savings", "saver"],
] as const)("finds %s options by everyday names", (field, query, choice) => {
  const change = vi.fn();
  render(<ProductPicker field={field} value={undefined} onChange={change} invalid={false} />);
  const input = screen.getByRole("combobox");
  fireEvent.change(input, { target: { value: query } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(change).toHaveBeenCalledWith(choice);
});

it("offers all loan types when the credit search uses the plural", () => {
  render(
    <ProductPicker field="creditProduct" value={undefined} onChange={vi.fn()} invalid={false} />,
  );
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "loans" } });
  expect(screen.getAllByRole("option")).toHaveLength(5);
});

it("opens a quote check instead of passing its selection to generic insurance", () => {
  const listener = vi.fn();
  const change = vi.fn();
  window.addEventListener("truequote:refine-query", listener, { once: true });
  render(
    <ProductPicker field="insuranceProduct" value={undefined} onChange={change} invalid={false} />,
  );
  fireEvent.click(screen.getByRole("option", { name: "Funeral cover" }));
  expect(change).not.toHaveBeenCalled();
  expect(listener.mock.calls[0][0].detail.promptText).toBe("Compare Funeral cover");
});
