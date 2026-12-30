"use client";
import { useFocusRing } from "./states";
import * as React from "react";
import { DotsThreeVertical } from "@phosphor-icons/react/dist/csr/DotsThreeVertical";
import { X } from "@phosphor-icons/react/dist/csr/X";
const Selection = React.createContext<{ value?: string; choose?: (v: string) => void }>({});
/**
 * Navigation and interaction components from the design cheatsheet
 * Tabs, segmented control, command palette, combobox, chips, badges, kebab menu, split button
 */

/**
 * Tabs Component
 * Row of labels that switch between different sections
 * Usage: <Tabs defaultValue="general">...</Tabs>
 *
 * Example:
 * <Tabs
 *   defaultValue="general"
 *   onValueChange={setValue}
 *   className="border-b"
 * >
 *   <Tabs.Tab value="general">General</Tabs.Tab>
 *   <Tabs.Tab value="team">Team</Tabs.Tab>
 *   <Tabs.Tab value="billing">Billing</Tabs.Tab>
 * </Tabs>
 */

interface TabsProps {
  children: React.ReactNode;
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  className?: string;
}

export function Tabs({ defaultValue, value, onValueChange, className, ...props }: TabsProps) {
  const [current, setCurrent] = React.useState(defaultValue);

  return (
    <div className={className} role="tablist">
      {/* Tabs would be rendered here - children are Tab components */}
      <Selection.Provider
        value={{
          value: value ?? current,
          choose: (v) => {
            setCurrent(v);
            onValueChange?.(v);
          },
        }}
      >
        {props.children}
      </Selection.Provider>
    </div>
  );
}

/** Individual Tab */
export function TabsTab({
  value,
  children,
  selected,
  className,
  ...props
}: {
  value: string;
  children: React.ReactNode;
  selected?: boolean;
  className?: string;
}) {
  const group = React.useContext(Selection);
  const { focusVisible } = useFocusRing();
  const active = selected ?? group.value === value;
  return (
    <button
      type="button"
      onClick={() => group.choose?.(value)}
      role="tab"
      aria-selected={active}
      data-state={active ? "selected" : "unchecked"}
      value={value}
      className={`
        ${focusVisible} inline-flex items-center whitespace-nowrap rounded-md
        px-4 py-2
        text-sm font-medium
        transition-colors
        data-[state=selected]:bg-accent-fill
        data-[state=selected]:text-on-accent
        data-[state=selected]:hover:bg-accent-deep
        data-[state=unchecked]:text-ink-muted
        data-[state=unchecked]:hover:bg-transparent
        ${className || ""}
      `}
      {...props}
    >
      {children}
    </button>
  );
}

/**
 * Segmented Control
 * Rounded box with options like Day/Week/Month on a chart
 * Keeps options together inside one compact control
 *
 * Usage: <SegmentedControl value={period} onValueChange={setPeriod}>
 *   <SegmentedControl.Value>Day</SegmentedControl.Value>
 *   <SegmentedControl.Value>Week</SegmentedControl.Value>
 *   <SegmentedControl.Value>Month</SegmentedControl.Value>
 * </SegmentedControl>
 */

interface SegmentedControlProps {
  children: React.ReactNode;
  value: string;
  onValueChange: (value: string) => void;
  className?: string;
}

export function SegmentedControl({
  value,
  onValueChange,
  className,
  ...props
}: SegmentedControlProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Period selection"
      className={`
        inline-flex
        rounded-full
        border
        border-hairline
        ${className || ""}
      `}
    >
      <Selection.Provider value={{ value, choose: onValueChange }}>
        {props.children}
      </Selection.Provider>
    </div>
  );
}

/** Segmented Control Value */
export function SegmentedControlValue({
  value,
  children,
  selected,
  className,
}: {
  value: string;
  children: React.ReactNode;
  selected?: boolean;
  className?: string;
}) {
  const group = React.useContext(Selection);
  const { focusVisible } = useFocusRing();
  const active = selected ?? group.value === value;
  return (
    <button
      type="button"
      onClick={() => group.choose?.(value)}
      role="radio"
      name="period"
      value={value}
      aria-checked={active}
      data-checked={active}
      className={`
        ${focusVisible} inline-flex items-center whitespace-nowrap rounded-md
        px-4 py-2
        text-sm font-medium
        transition-colors
        data-[checked=true]:bg-accent-fill
        data-[checked=true]:text-on-accent
        data-[checked=true]:hover:bg-accent-deep
        data-[checked=false]:text-ink-muted
        data-[checked=false]:hover:bg-transparent
        ${className || ""}
      `}
    >
      {children}
    </button>
  );
}

/**
 * Chip Component
 * Small rounded element for filtering/tagging
 * Selected chips fill; deselected can have remove x
 *
 * Usage: <Chip selected>Comprehensive</Chip>
 *        <Chip selected onRemove={handleRemove}>Comprehensive</Chip>
 */

interface ChipProps {
  selected?: boolean;
  onRemove?: () => void;
  children: React.ReactNode;
  className?: string;
}

export function Chip({ selected, onRemove, children, className }: ChipProps) {
  return (
    <div
      role="button"
      aria-label={selected ? "remove chip" : "select chip"}
      className={`
        inline-flex items-center whitespace-nowrap rounded-full
        px-2.5 py-1
        text-xs font-medium
        transition-colors
        data-[selected=true]:bg-accent-soft
        data-[selected=true]:text-accent
        data-[selected=true]:hover:bg-inset
        data-[selected=false]:bg-muted
        data-[selected=false]:text-ink-muted
        data-[selected=false]:hover:bg-inset
        ${className || ""}
      `}
      onClick={!selected ? undefined : onRemove}
    >
      {children}
      {selected && <X aria-hidden className="ml-2 size-3" weight="bold" />}
    </div>
  );
}

/**
 * Badge Component
 * Small label showing status or number (Paid, Pending, Overdue)
 * Similar to chip but only displays information, not clickable
 *
 * Usage: <Badge variant="paid">Paid</Badge>
 *        <Badge variant="pending">Pending</Badge>
 *        <Badge variant="overdue">Overdue</Badge>
 */

interface BadgeProps {
  variant?: "paid" | "pending" | "overdue" | "recommended" | "popular";
  children: React.ReactNode;
  className?: string;
}

export function Badge({ variant, children, className }: BadgeProps) {
  const variants = {
    paid: "bg-verify-soft text-verify",
    pending: "bg-catch-soft text-catch",
    overdue: "bg-warn-soft text-warn",
    recommended: "bg-accent-soft text-accent",
    popular: "bg-accent-soft text-accent",
  };

  return (
    <span
      className={`
        inline-flex items-center whitespace-nowrap rounded-full
        px-2.5 py-0.5
        text-xs font-medium
        ${variant ? variants[variant] : "bg-ink text-canvas"}
        ${className || ""}
      `}
    >
      {children}
    </span>
  );
}

/**
 * Kebab Menu (vertical dots menu)
 * Three vertical dots revealing Edit, Duplicate, Delete
 *
 * Usage: <KebabMenu onAction={action}>
 *   <KebabMenu.Item>Edit</KebabMenu.Item>
 *   <KebabMenu.Item>Duplicate</KebabMenu.Item>
 *   <KebabMenu.Item>Delete</KebabMenu.Item>
 * </KebabMenu>
 */

interface KebabMenuProps {
  items: Array<{ label: string; onClick: () => void }>;
  trigger?: React.ReactNode;
  className?: string;
}

export function KebabMenu({ items, trigger, className }: KebabMenuProps) {
  return (
    <details className={className}>
      <summary aria-label="More actions">
        {trigger ?? <DotsThreeVertical aria-hidden className="size-5" weight="bold" />}
      </summary>
      {items.map((item) => (
        <KebabMenuItem key={item.label} {...item} />
      ))}
    </details>
  );
}
/** Kebab Menu Item */
export function KebabMenuItem({
  label,
  onClick,
  className,
}: {
  label: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`
        w-full
        padding-y-2
        padding-x-4
        text-sm
        text-ink-muted
        hover:bg-inset
        hover:text-ink
        ${className || ""}
      `}
    >
      {label}
    </button>
  );
}

/**
 * Split Button
 * Button with primary action and arrow opening menu with related actions
 * Primary part triggers main action; small arrow opens dropdown
 *
 * Usage: <SplitButton
 *   primaryAction={getQuote}
 *   dropdownItems={[{ label: "Schedule callback", onClick }]}
 * >
 *   Get Quote
 * </SplitButton>
 */

interface SplitButtonProps {
  primaryAction: () => void;
  dropdownItems: Array<{ label: string; onClick: () => void }>;
  className?: string;
}

export function SplitButton({ primaryAction, dropdownItems, className }: SplitButtonProps) {
  return (
    <div className={`inline-flex rounded-md border hairline overflow-hidden ${className || ""}`}>
      {/* Primary button */}
      <button
        onClick={primaryAction}
        className={`
          flex-1
          rounded-md-none
          px-4
          py-2
          text-sm font-medium
          whitespace-nowrap
          transition-colors
          hover:bg-inset
        `}
      >
        Get Quote
      </button>

      <KebabMenu items={dropdownItems} />
    </div>
  );
}

/**
 * Combobox (type-ahead dropdown)
 * Dropdown you can type into - list gets shorter as you type
 * Much better than normal dropdown for long lists (country selection, etc.)
 *
 * Usage: <Combobox
 *   items={countries}
 *   onSelect={setSelectedCountry}
 *   placeholder="Select country"
 * >
 *   {items.map(country => (
 *     <Combobox.Option key={country} value={country}>{country}</Combobox.Option>
 *   ))}
 * </Combobox>
 */

interface ComboboxOption {
  value: string;
  label: string;
}

interface ComboboxProps {
  items: ComboboxOption[];
  onSelect: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export function Combobox({ items, onSelect, placeholder = "Select", className }: ComboboxProps) {
  const id = React.useId();
  return (
    <>
      <input
        list={id}
        className={className}
        placeholder={placeholder}
        onChange={(e) => {
          const item = items.find((i) => i.label === e.currentTarget.value);
          if (item) onSelect(item.value);
        }}
      />
      <datalist id={id}>
        {items.map((item) => (
          <ComboboxOption key={item.value} {...item} />
        ))}
      </datalist>
    </>
  );
}
export function ComboboxOption({ label }: ComboboxOption) {
  return <option value={label} />;
}
