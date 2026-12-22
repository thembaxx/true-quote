"use client";

import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { ElementType } from "react";

export type IconSize = "sm" | "md" | "lg";

const SIZE: Record<IconSize, string> = {
  sm: "size-3.5",
  md: "size-5",
  lg: "size-6",
};

export type IconWeight = "thin" | "light" | "regular" | "bold" | "fill" | "duotone";

export interface IconProps {
  /** A phosphor icon component, e.g. `ArrowDown`. Central import point keeps phosphor everywhere. */
  icon: ElementType;
  size?: IconSize;
  weight?: IconWeight;
  className?: string;
  /** Hide the icon from assistive technology (decorative). Defaults to true. */
  ariaHidden?: boolean;
}

function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function Icon({
  icon: IconComponent,
  size = "md",
  weight,
  className,
  ariaHidden = true,
  ...props
}: IconProps) {
  return (
    <IconComponent
      {...props}
      aria-hidden={ariaHidden || undefined}
      className={cn(SIZE[size], className)}
      {...(weight ? { weight } : {})}
    />
  );
}
