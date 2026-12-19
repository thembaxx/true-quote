/**
 * Client-readable presentation flags. The adaptive GP pair view is a rollout
 * decision, so it reads the same rule the server parses (kill-switch.ts) but
 * from the inlined public variable, following the repository's existing
 * client-flag pattern. Default on; set NEXT_PUBLIC_ADAPTIVE_GP_VIEW=0 to
 * restore the original reply without rewriting recorded turns.
 */
import { parseAdaptiveGpView } from "@/lib/kill-switch";

export const ADAPTIVE_GP_VIEW_ENABLED = parseAdaptiveGpView(
  process.env.NEXT_PUBLIC_ADAPTIVE_GP_VIEW ?? "1",
);
