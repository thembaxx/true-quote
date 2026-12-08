import { defineRegistry } from "@json-render/react";
import { uiCatalog } from "@/lib/catalog";
import { SectionGrid } from "@/components/cards/SectionGrid";
import { MetricCard } from "@/components/cards/MetricCard";
import { ProductComparisonCard } from "@/components/cards/ProductComparisonCard";
import { AnnualCostCard } from "@/components/cards/AnnualCostCard";
import { ScenarioSimulatorCard } from "@/components/cards/ScenarioSimulatorCard";
import { ActionButton } from "@/components/cards/ActionButton";
import { CompareTableCard } from "@/components/cards/CompareTableCard";
import { CaveatsCard } from "@/components/cards/CaveatsCard";
import { RefineButton } from "@/components/cards/RefineButton";
import { ChartCard } from "@/components/cards/ChartCard";
import { IntakeCard } from "@/components/intake/IntakeCard";
import { UnavailableCard } from "@/components/cards/UnavailableCard";
import { dispatchRefineQuery, scenarioPrompt } from "@/lib/refine-event";

/** Maps every catalog component to its React card, and every catalog action to its handler. */
export const { registry } = defineRegistry(uiCatalog, {
  components: {
    SectionGrid: ({ props, children }) => <SectionGrid {...props}>{children}</SectionGrid>,
    MetricCard: ({ props }) => <MetricCard {...props} />,
    ProductComparisonCard: ({ props }) => <ProductComparisonCard {...props} />,
    AnnualCostCard: ({ props }) => <AnnualCostCard {...props} />,
    ScenarioSimulatorCard: ({ props }) => <ScenarioSimulatorCard {...props} />,
    ActionButton: ({ props }) => <ActionButton {...props} />,
    CompareTableCard: ({ props }) => <CompareTableCard {...props} />,
    CaveatsCard: ({ props }) => <CaveatsCard {...props} />,
    ChartCard: ({ props }) => <ChartCard {...props} />,
    RefineButton: ({ props, emit, on }) => {
      const bound = on?.("press")?.bound ?? false;
      return <RefineButton {...props} onPress={bound ? () => emit("press") : undefined} />;
    },
    IntakeCard: ({ props }) => <IntakeCard {...props} />,
    UnavailableCard: ({ props }) => <UnavailableCard {...props} />,
  },
  actions: {
    refineQuery: async (params) => {
      dispatchRefineQuery(params?.promptText ?? "");
    },
    runScenario: async (params) => {
      if (!params) return;
      dispatchRefineQuery(scenarioPrompt(params.planName, params.scenario));
    },
  },
});
