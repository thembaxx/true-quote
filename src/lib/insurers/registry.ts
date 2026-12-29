import { runSandbox, QuoteFailure, type SandboxAdapter } from "./gateway";
import { rootSandbox } from "./root";
import { rootGadgetSandbox } from "./root-gadgets";

// Lazy factories keep credentials on the server and let each adapter fail independently.
const adapters = new Map<string, () => SandboxAdapter>([
  ["root/workbench-demo-v1", rootSandbox],
  ["root/gadget-v1", rootGadgetSandbox],
]);

export async function exerciseProvider(
  provider: string,
  scenario: string,
  cancelled?: AbortSignal,
) {
  const factory = adapters.get(provider + "/" + scenario);
  if (!factory) throw new QuoteFailure("unavailable");
  const adapter = factory();
  if (adapter.id !== provider || scenario !== adapter.scenario)
    throw new QuoteFailure("unavailable");
  const deadline = AbortSignal.timeout(12000);
  const signal = cancelled ? AbortSignal.any([cancelled, deadline]) : deadline;
  try {
    return await runSandbox(adapter, signal);
  } catch (error) {
    if (signal.aborted) throw new QuoteFailure("timeout");
    if (error instanceof QuoteFailure) throw error;
    throw new QuoteFailure("upstream");
  }
}
