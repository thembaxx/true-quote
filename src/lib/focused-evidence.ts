import "@/lib/zod-jitless";
import { changedSources } from "./rate-history";
import { isToolUIPart, type UIMessage } from "ai";
import { buildSpecFromParts } from "@json-render/react";
import { resolveRenderedSpec } from "./deterministic-spec";
import { verifySpec, specIsCheckable } from "./verify/grounding";
import { readInlineSummary } from "./inline-result";
import { readTurnSummary } from "./turn-summary";
import { assumptionChips } from "./assumptions";
import { productLabel } from "./categories";

export function evidenceFor(message?: UIMessage) {
  if (message?.role !== "assistant") return null;
  const parts = message.parts;
  if (changedSources(parts).length) return null;
  const tools = parts.filter(isToolUIPart);
  if (!tools.length || tools.some((t) => t.state !== "output-available")) return null;
  const spec = resolveRenderedSpec(buildSpecFromParts(parts), parts);
  if (!spec || !specIsCheckable(spec)) return null;
  const report = verifySpec(spec, parts);
  if (!report.ok || !report.figures || report.warnings.some((w) => w.code === "untraced_prose"))
    return null;
  const inputs = tools.flatMap((t) => {
    const out = t.output as { inputs?: Record<string, unknown> } | undefined;
    return out?.inputs ? [out.inputs] : [];
  });
  const offers = readInlineSummary(spec)?.offers ?? [];
  const comparable =
    tools.length === 1 &&
    tools[0].type !== "tool-planHousehold" &&
    offers.length > 0 &&
    offers.every(
      (o) =>
        o.finePrintCatch &&
        o.category === offers[0].category &&
        productLabel(o.category, o.productId) ===
          productLabel(offers[0].category, offers[0].productId),
    ) &&
    new Set(offers.map((o) => o.productId)).size === offers.length;
  return {
    months:
      inputs.length === 1 && typeof inputs[0].termMonths === "number"
        ? inputs[0].termMonths
        : undefined,
    summary: readTurnSummary(message),
    offers,
    comparable,
    tool: tools[0].type,
    chips: assumptionChips(inputs),
    caveats: Object.values(spec.elements).flatMap((el) =>
      el.type === "CaveatsCard" && Array.isArray(el.props.items)
        ? el.props.items.filter((item): item is string => typeof item === "string")
        : [],
    ),
  };
}
