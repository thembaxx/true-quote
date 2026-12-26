"use client";
import * as React from "react";
import * as AccordionPrimitive from "@radix-ui/react-accordion";
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown";
import { cn } from "@/lib/utils";
/**
 * The desk's accordion: Radix owns the disclosure semantics (button trigger,
 * aria-expanded, roving focus), with smooth grid-row + opacity reveal and
 * crisp chevron rotation on the house curve.
 */
function Accordion({ ...props }: React.ComponentProps<typeof AccordionPrimitive.Root>) {
  return <AccordionPrimitive.Root data-slot="accordion" {...props} />;
}
function AccordionItem({
  className,
  ...props
}: React.ComponentProps<typeof AccordionPrimitive.Item>) {
  return (
    <AccordionPrimitive.Item
      data-slot="accordion-item"
      className={cn("min-w-0", className)}
      {...props}
    />
  );
}
function AccordionTrigger({
  className,
  children,
  ...props
}: React.ComponentProps<typeof AccordionPrimitive.Trigger>) {
  return (
    <AccordionPrimitive.Header className="flex">
      <AccordionPrimitive.Trigger
        data-slot="accordion-trigger"
        className={cn(
          "group flex min-h-11 flex-1 items-center justify-between gap-3 rounded-control py-2 text-left text-body font-medium text-ink transition-colors duration-micro ease-ui active:bg-inset/60 [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-50",
          className,
        )}
        {...props}
      >
        {children}
        <CaretDown
          aria-hidden
          weight="bold"
          className="size-4 shrink-0 text-ink-subtle transition-transform duration-short ease-ui group-data-[state=open]:rotate-180 group-data-[state=open]:text-ink"
        />
      </AccordionPrimitive.Trigger>
    </AccordionPrimitive.Header>
  );
}
function AccordionContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof AccordionPrimitive.Content>) {
  return (
    <AccordionPrimitive.Content
      data-slot="accordion-content"
      className="accordion-grid overflow-hidden text-body"
      {...props}
    >
      <div className="accordion-grid-inner">
        <div className={cn("pb-3", className)}>{children}</div>
      </div>
    </AccordionPrimitive.Content>
  );
}
/**
 * One standalone disclosure, the shape most inline `details` blocks had:
 * a single collapsible item with a text trigger. Reach for the compound
 * parts when a group shares state or the trigger is not plain text.
 */
function Disclosure({
  label,
  children,
  className,
  triggerClassName,
  contentClassName,
  defaultOpen = false,
  onOpenChange,
}: {
  label: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  triggerClassName?: string;
  contentClassName?: string;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  return (
    <Accordion
      type="single"
      collapsible
      defaultValue={defaultOpen ? "content" : undefined}
      onValueChange={(value) => onOpenChange?.(Boolean(value))}
      className={className}
    >
      <AccordionItem value="content">
        <AccordionTrigger className={triggerClassName}>{label}</AccordionTrigger>
        <AccordionContent className={contentClassName}>{children}</AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
export { Accordion, AccordionItem, AccordionTrigger, AccordionContent, Disclosure };
