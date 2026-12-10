import type { MDXComponents } from "mdx/types";

import { Faq } from "@/components/faq";

/**
 * Global MDX components (plans/019 pilot). Only the parents a page
 * actually uses are registered here; add one when a page needs it.
 */
export function useMDXComponents(): MDXComponents {
  return { Faq };
}
