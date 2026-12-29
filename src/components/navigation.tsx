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
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  className?: string;
}

export function Tabs({ defaultValue, value, onValueChange, className, ...props }: TabsProps) {
  const selected = value || defaultValue;

  return (
    <div className={className} role="tablist" {...props}>
      {/* Tabs would be rendered here - children are Tab components */}
      {props.children}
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
  return (
    <button
      role="tab"
      selected={selected || false}
      value={value}
      className`
        inline-flex items-center rounded-md
        px-4 py-2
        text-sm font-medium
        transition-colors
        data-[state=selected]:bg-brand-600
        data-[state=selected]:text-white
        data-[state=selected]:hover:bg-brand-500
        data-[state=unchecked]:text-ink-muted
        data-[state=unchecked]:hover:bg-transparent
        ${className || ""}
      `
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
  value: string;
  onValueChange: (value: string) => void;
  className?: string;
}

export function SegmentedControl({ value, onValueChange, className, ...props }: SegmentedControlProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Period selection"
      className`
        inline-flex
        rounded-full
        border
        border-hairline
        ${className || ""}
      `
      {...props}
    >
      {props.children}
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
  return (
    <button
      role="radio"
      name="period"
      value={value}
      checked={selected || false}
      className`
        inline-flex items-center rounded-md
        px-4 py-2
        text-sm font-medium
        transition-colors
        data-[checked=true]:bg-brand-600
        data-[checked=true]:text-white
        data-[checked=true]:hover:bg-brand-500
        data-[checked=false]:text-ink-muted
        data-[checked=false]:hover:bg-transparent
        ${className || ""}
      `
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
      className`
        inline-flex items-center rounded-full
        px-2.5 py-1
        text-xs font-medium
        transition-colors
        data-[selected=true]:bg-brand-100
        data-[selected=true]:text-brand-800
        data-[selected=true]:hover:bg-brand-200
        data-[selected=false]:bg-muted
        data-[selected=false]:text-ink-muted
        data-[selected=false]:hover:bg-muted-soft
        ${className || ""}
      `
      onClick={!selected ? undefined : onRemove}
    >
      {children}
      {selected && (
        <svg
          className="ml-2 w-3 h-3"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path d="M18 6L6 18M6 6l12 12" />
        </svg>
      )}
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
    paid: "bg-green-100 text-green-800",
    pending: "bg-amber-100 text-amber-800",
    overdue: "bg-red-100 text-red-800",
    recommended: "bg-brand-100 text-brand-800",
    popular: "bg-purple-100 text-purple-800",
  };

  return (
    <span
      className`
        inline-flex items-center rounded-full
        px-2.5 py-0.5
        text-xs font-medium
        ${variants[variant] || "bg-ink-mute text-white"}
        ${className || ""}
      `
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
  trigger: React.MouseEvent;
  className?: string;
}

export function KebabMenu({ items, trigger, className }: KebabMenuProps) {
  // Simple version - in production would have dropdown positioning
  return (
    <div
      className`
        position-relative
        inline-block
        ${className || ""}
      `
    >
      {/* Trigger area - three dots */}
      <div
        className`
          cursor-pointer
          flex
          items-center
          justify-center
          w-8 h-8
          rounded-md
          bg-white
          text-ink-muted
          hover:bg-gray-100
          data-[state=open]:absolute
          data-[state=open]:right-0
          data-[state=open]:top-full
          data-[state=open]:mt-2
          data-[state=open]:bg-white
          data-[state=open]:shadow-medium
        `
      >
        <span className="h-px w-1/2 bg-ink-mute" />
        <span className="h-px w-1/2 bg-ink-mute" />
        <span className="h-px w-1/2 bg-ink-mute" />
      </div>
    </div>
  );
}

/** Kebab Menu Item */
export function KebabMenuItem({ label, onClick, className }: { label: string; onClick: () => void; className?: string }) {
  return (
    <button
      onClick={onClick}
      className`
        w-full
        padding-y-2
        padding-x-4
        text-sm
        text-ink-muted
        hover:bg-gray-100
        hover:text-ink
        ${className || ""}
      `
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
    <div className="inline-flex rounded-md border hairline overflow-hidden ${className || ""}">
      {/* Primary button */}
      <button
        onClick={primaryAction}
        className`
          flex-1
          rounded-md-none
          px-4
          py-2
          text-sm font-medium
          transition-colors
          hover:bg-gray-100
        `
      >
        Get Quote
      </button>

      {/* Dropdown arrow */}
      <div className="px-4 py-2">
        <svg
          className="w-3 h-3"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </div>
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
  return (
    <div className="relative">
      <input
        type="text"
        placeholder={placeholder}
        className`
          w-full rounded-md border hairline py-2
          pl-10
          text-sm
          focus:outline-none
          focus:border-brand-600
          data-[list]:bg-white
          data-[state=open]:z-20
          data-[state=open]:data-[above]:bottom-full
          data-[state=open]:data-[above]:left-0
        `
        onInput={(e) => {
          const filter = e.target.value.toLowerCase();
          // Simple filtering - would be enhanced in production
          const matched = items.filter((item) =>
            item.label.toLowerCase().includes(filter)
          );
          // Would render suggestions here
        }}
      />
      {/* Suggestions would render below */}
    </div>
  );
}

/** Combobox Option */
export function ComboboxOption({
  value,
  label,
  selected,
  className,
}: {
  value: string;
  label: string;
  selected?: boolean;
  className?: string;
}) {
  return (
    <div
      role="option"
      selected={selected || false}
      className`
        padding-y-2
        padding-x-4
        text-sm
        transition-colors
        data-[selected=true]:bg-brand-100
        data-[selected=true]:text-brand-800
        ${className || ""}
      `
    >
      {label}
    </div>
  );
}