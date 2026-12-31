/**
 * Runs once when a Next.js server instance starts. Expired journal rows,
 * stream files and ownership rows are pruned even on a process that never
 * opens a run journal, and the daily sweep keeps running afterwards.
 * Node-only modules are imported lazily so the edge runtime never bundles them.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startRetention } = await import("@/lib/runs");
    startRetention();
  }
}
