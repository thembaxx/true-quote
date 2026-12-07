import { redirect } from "next/navigation";

/**
 * The redirect reads the request's query string, so this segment is allowed to
 * block rather than prerender: there is no meaningful static shell for a URL
 * that only exists to forward an old link. See the `instant` route config.
 */
export const instant = false;

/**
 * The desk lives at `/` now. Keep old links working, including `?q=` deep
 * links, by forwarding the question to the new entry point.
 */
export default async function QuoteRedirect({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const { q } = await searchParams;
  const prompt = Array.isArray(q) ? q[0] : q;
  redirect(prompt ? `/?q=${encodeURIComponent(prompt)}` : "/");
}
