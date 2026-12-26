import { redirect } from "next/navigation";

/** The desk lives at `/app`. Forward old /quote links there. */
export default function QuoteRedirect() {
  redirect("/app");
}
