import "@/lib/zod-jitless";
import { defineRegistry } from "@json-render/react";
import { uiCatalog } from "@/lib/catalog";
import { SectionGrid } from "@/components/cards/SectionGrid";
import { MetricCard } from "@/components/cards/MetricCard";
import { MedicalAidCard } from "@/components/cards/MedicalAidCard";
import { InsuranceCard } from "@/components/cards/InsuranceCard";
import { PersonalLoanCard } from "@/components/cards/PersonalLoanCard";
import { CreditCardLimitCard } from "@/components/cards/CreditCardLimitCard";
import { CreditCardPayoffCard } from "@/components/cards/CreditCardPayoffCard";
import { HomeLoanCard } from "@/components/cards/HomeLoanCard";
import { AnnualCostCard } from "@/components/cards/AnnualCostCard";
import { ScenarioSimulatorCard } from "@/components/cards/ScenarioSimulatorCard";
import { ActionButton } from "@/components/cards/ActionButton";
import { CompareTableCard } from "@/components/cards/CompareTableCard";
import { RefineButton } from "@/components/cards/RefineButton";
import { ChartCard } from "@/components/cards/ChartCard";
import { IntakeCard } from "@/components/intake/IntakeCard";
import { UnavailableCard } from "@/components/cards/UnavailableCard";
import { MicroTool } from "@/components/MicroTool";
import { QuoteChecklist } from "@/components/QuoteChecklist";
import { dispatchRefineQuery, scenarioPrompt } from "@/lib/refine-event";

/** Maps every catalog component to its React card, and every catalog action to its handler. */
export const { registry } = defineRegistry(uiCatalog, {
  components: {
    SectionGrid: ({ props, children }) => <SectionGrid {...props}>{children}</SectionGrid>,
    MetricCard: ({ props }) => <MetricCard {...props} />,
    MedicalAidCard: ({ props }) => <MedicalAidCard {...props} />,
    InsuranceCard: ({ props }) => <InsuranceCard {...props} />,
    PersonalLoanCard: ({ props }) => <PersonalLoanCard {...props} />,
    CreditCardLimitCard: ({ props }) => <CreditCardLimitCard {...props} />,
    CreditCardPayoffCard: ({ props }) => <CreditCardPayoffCard {...props} />,
    HomeLoanCard: ({ props }) => <HomeLoanCard {...props} />,
    AnnualCostCard: ({ props }) => <AnnualCostCard {...props} />,
    ScenarioSimulatorCard: ({ props }) => <ScenarioSimulatorCard {...props} />,
    ActionButton: ({ props }) => <ActionButton {...props} />,
    CompareTableCard: ({ props }) => <CompareTableCard {...props} />,
    // Rendered by AssistantReply below the verification pill, not in the
    // deck. The element stays in the spec so the verifier still checks its
    // items against the tool results; only the in-deck slot is empty.
    CaveatsCard: () => null,
    // Balance series have no verified benchmark yet. Never pass a model-supplied threshold.
    ChartCard: ({ props }) => <ChartCard {...props} threshold={undefined} showEndpoint />,
    RefineButton: ({ props, emit, on }) => {
      const bound = on?.("press")?.bound ?? false;
      return <RefineButton {...props} onPress={bound ? () => emit("press") : undefined} />;
    },
    IntakeCard: ({ props }) => <IntakeCard {...props} />,
    UnavailableCard: ({ props }) => <UnavailableCard {...props} />,
    MicroToolCard: ({ props }) => <MicroTool planA={props.planA} planB={props.planB} />,
    // Questions derive from the product's declared rate-table gaps in the
    // component, so the card carries no model-written items to verify.
    QuoteCheckCard: ({ props }) => (
      <QuoteChecklist productId={props.productId} category={props.category} />
    ),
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
