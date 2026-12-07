import { redirect } from "next/navigation";

/** The desk lives at `/`. Forward old /quote links there. */
export default function QuoteRedirect() {
  redirect("/");
}
