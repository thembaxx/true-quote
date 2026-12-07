import { defineRegistry } from "@json-render/react";
import { uiCatalog } from "@/lib/catalog";
import { SectionGrid } from "@/components/cards/SectionGrid";
import { MetricCard } from "@/components/cards/MetricCard";
import { ProductComparisonCard } from "@/components/cards/ProductComparisonCard";
import { AnnualCostCard } from "@/components/cards/AnnualCostCard";
import { ScenarioSimulatorCard } from "@/components/cards/ScenarioSimulatorCard";
import { ActionButton } from "@/components/cards/ActionButton";
import { IntakeCard } from "@/components/intake/IntakeCard";
import { UnavailableCard } from "@/components/cards/UnavailableCard";

/** Maps every catalog component to its React card. */
export const { registry } = defineRegistry(uiCatalog, {
  components: {
    SectionGrid: ({ props, children }) => (
      <SectionGrid {...props}>{children}</SectionGrid>
    ),
    MetricCard: ({ props }) => <MetricCard {...props} />,
    ProductComparisonCard: ({ props }) => <ProductComparisonCard {...props} />,
    AnnualCostCard: ({ props }) => <AnnualCostCard {...props} />,
    ScenarioSimulatorCard: ({ props }) => <ScenarioSimulatorCard {...props} />,
    ActionButton: ({ props }) => <ActionButton {...props} />,
    IntakeCard: ({ props }) => <IntakeCard {...props} />,
    UnavailableCard: ({ props }) => <UnavailableCard {...props} />,
  },
});
