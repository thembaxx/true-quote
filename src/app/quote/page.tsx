import { redirect } from "next/navigation";

// This segment only redirects, so there is no UI to validate for instant
// navigation. Opting out keeps the redirect from being reported as a blocker.
export const instant = false;

/** The desk lives at `/`. Forward old /quote links there. */
export default function QuoteRedirect() {
  redirect("/");
}
