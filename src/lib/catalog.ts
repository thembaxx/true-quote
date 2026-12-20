import { defineCatalog } from "@json-render/core";
import { schema } from "@json-render/react/schema";
import { z } from "zod";
import { FIELD_IDS } from "@/lib/intake";

const zarAmount = z.number().min(0).max(100_000_000);
const pctAmount = z.number().min(0).max(100);

/** Props every category offer card shares; each card adds only its own figures. */
const offerCardBase = {
  productId: z.string().max(80),
  category: z.enum(["medical", "insurance", "credit"]),
  provider: z.string().max(60),
  name: z.string().max(80),
  monthlyZar: zarAmount,
  highlight: z.string().max(120).optional(),
  rank: z.number().int().min(1).optional(),
  withinBudget: z.boolean().optional(),
  /** Quantified impact copied from the tool row (the catch, sized). Never computed. */
  impactZar: zarAmount.optional(),
  impactLabel: z.string().max(80).optional(),
  /** Overrides the card's one detail action label; the catch still leads the card. */
  nextActionLabel: z.string().max(40).optional(),
  categoryChip: z.enum(["cash-flow", "spending", "reserves", "savings", "credit"]).optional(),
};

/**
 * Generative UI catalog. Every prop maps 1:1 to a field returned by a tool in
 * src/lib/tools.ts, so the model copies values instead of computing them.
 */
export const uiCatalog = defineCatalog(schema, {
  components: {
    SectionGrid: {
      props: z.object({
        title: z.string().max(80),
        subtitle: z.string().max(200).optional(),
        columns: z.number().int().min(1).max(3),
      }),
      slots: ["default"],
      description:
        "Layout wrapper for comparisons. Wrap every group of AnnualCostCard, MedicalAidCard, InsuranceCard, PersonalLoanCard, CreditCardLimitCard, CreditCardPayoffCard, HomeLoanCard, MetricCard or ScenarioSimulatorCard in one SectionGrid. columns: 1 to 3.",
    },
    MetricCard: {
      props: z.object({
        label: z.string().max(60),
        value: z.string().max(40),
        amountZar: zarAmount.optional(),
        cadence: z.enum(["month", "year", "term", "once"]).optional(),
        hint: z.string().max(160).optional(),
        tone: z.enum(["emerald", "amber", "neutral"]).optional(),
      }),
      description:
        "A single headline figure, such as a cheapest premium, an expected co-payment, an expected annual gap or a total cost. value is pre-formatted text such as 'R2 040 / month'. Always also set amountZar to the same tool figure as a number (for example monthlyPremiumZar, annualTotalZar, monthlyTotalZar, budgetGapZar or totalCostZar) and cadence to its unit (month, year, term or once): the typed amount is what gets checked.",
    },
    MedicalAidCard: {
      props: z.object({
        ...offerCardBase,
        finePrintCatch: z.string().max(300),
        tier: z.enum(["hospital-only", "saver", "comprehensive"]).optional(),
        gpCoverPct: pctAmount.optional(),
        specialistCoverPct: pctAmount.optional(),
        dayClinicCoverPct: pctAmount.optional(),
        admissionCoverPct: pctAmount.optional(),
        chronicMedsCoverPct: pctAmount.optional(),
        gpCopayZar: zarAmount.optional(),
        specialistCopayZar: zarAmount.optional(),
        admissionCopayZar: zarAmount.optional(),
        lateJoinerPenaltyPct: pctAmount.optional(),
        lateJoinerPenaltyZar: zarAmount.optional(),
        dayToDayNote: z.string().min(1).max(120).optional(),
        waitingPeriodNote: z.string().min(1).max(200).optional(),
        annualZar: zarAmount.optional(),
      }),
      description:
        "One medical scheme plan from searchMedicalPlans (or a household medical part). The premium heroes, then cover-share bars show what the scheme pays (gpCoverPct, specialistCoverPct, dayClinicCoverPct, admissionCoverPct, chronicMedsCoverPct). Field map: productId = planId; provider = scheme; name = plan; monthlyZar = monthlyPremiumZar; highlight = highlight when present. Copy tier, the five cover shares, the co-payments gpCopayZar, specialistCopayZar, admissionCopayZar, lateJoinerPenaltyPct and lateJoinerPenaltyZar (when both age inputs were given), dayToDayNote, waitingPeriodNote, withinBudget and annualZar (a household part) exactly when the row carries them; omit any field it does not. finePrintCatch is REQUIRED and shown as an amber callout. Copy impactZar, impactLabel, nextActionLabel and categoryChip exactly when the row carries them; omit any field it does not. Shortlist is built in.",
    },
    InsuranceCard: {
      props: z.object({
        ...offerCardBase,
        finePrintCatch: z.string().max(300),
        excessZar: zarAmount.optional(),
        annualPremiumZar: zarAmount.optional(),
      }),
      description:
        "One short-term or life insurance quote from searchInsuranceQuotes (or a household insurance part). The premium heroes, then the excess per claim spotlights what the policyholder pays when claiming. Field map: productId = planId; provider = provider; name = plan; monthlyZar = monthlyPremiumZar; highlight = highlight when present. Copy excessZar, annualPremiumZar and withinBudget exactly when the row carries them; omit any field it does not. finePrintCatch is REQUIRED and shown as an amber callout. Copy impactZar, impactLabel, nextActionLabel and categoryChip exactly when the row carries them; omit any field it does not. Shortlist is built in.",
    },
    PersonalLoanCard: {
      props: z.object({
        ...offerCardBase,
        finePrintCatch: z.string().max(300),
        annualRatePct: pctAmount.optional(),
        monthlyInstalmentZar: zarAmount.optional(),
        monthlyServiceFeeZar: zarAmount.optional(),
        monthlyCreditLifeZar: zarAmount.optional(),
        initiationFeeZar: zarAmount.optional(),
        totalCostZar: zarAmount.optional(),
        totalRepayableZar: zarAmount.optional(),
      }),
      description:
        "One personal or car loan offer from calculateCreditOptions (or a household loan part). The monthly total heroes, then a breakdown bar splits it into instalment, service fee and credit life. Field map: productId = offerId; provider = lender; name = product; monthlyZar = monthlyTotalZar; highlight = highlight when present. Copy annualRatePct, monthlyInstalmentZar, monthlyServiceFeeZar, monthlyCreditLifeZar, initiationFeeZar, totalCostZar, totalRepayableZar and withinBudget exactly when the row carries them; omit any field it does not. finePrintCatch is REQUIRED and shown as an amber callout. Copy impactZar, impactLabel, nextActionLabel and categoryChip exactly when the row carries them; omit any field it does not. Shortlist is built in.",
    },
    CreditCardLimitCard: {
      props: z.object({
        ...offerCardBase,
        finePrintCatch: z.string().max(300),
        annualRatePct: pctAmount.optional(),
        monthlyFeeZar: zarAmount.optional(),
        minLimitZar: zarAmount.optional(),
        maxLimitZar: zarAmount.optional(),
        desiredLimitZar: zarAmount.optional(),
      }),
      description:
        "One bank's credit card from searchCreditCards, for a wanted limit. The account fee a month heroes, then a limit-range bar marks the wanted limit (desiredLimitZar, the search's wanted limit) inside the range this card can offer (minLimitZar to maxLimitZar). Field map: productId = offerId; provider = lender (the bank); name = product; monthlyZar = monthlyFeeZar (the account fee a month); highlight = highlight when present. Copy annualRatePct, monthlyFeeZar, minLimitZar, maxLimitZar and desiredLimitZar exactly when the result carries them. finePrintCatch is REQUIRED and shown as an amber callout. Copy impactZar, impactLabel, nextActionLabel and categoryChip exactly when the row carries them; omit any field it does not. Shortlist is built in.",
    },
    CreditCardPayoffCard: {
      props: z.object({
        ...offerCardBase,
        finePrintCatch: z.string().max(300),
        annualRatePct: pctAmount.optional(),
        monthlyFeeZar: zarAmount.optional(),
        monthsToSettle: z.number().int().min(0).max(1200).optional(),
        totalCostZar: zarAmount.optional(),
        totalRepayableZar: zarAmount.optional(),
      }),
      description:
        "One credit card payoff offer from calculateCreditCardOptions, settling a balance owed. The fixed monthly payment heroes, then the cost to settle spotlights totalCostZar over monthsToSettle. Field map: productId = offerId; provider = lender; name = product; monthlyZar = monthlyPaymentZar (the fixed monthly payment); highlight = highlight when present. Copy annualRatePct, monthlyFeeZar, monthsToSettle, totalCostZar, totalRepayableZar and withinBudget exactly when the row carries them; omit any field it does not. finePrintCatch is REQUIRED and shown as an amber callout. Copy impactZar, impactLabel, nextActionLabel and categoryChip exactly when the row carries them; omit any field it does not. Shortlist is built in.",
    },
    HomeLoanCard: {
      props: z.object({
        ...offerCardBase,
        finePrintCatch: z.string().max(300),
        annualRatePct: pctAmount.optional(),
        monthlyFeeZar: zarAmount.optional(),
        totalCostZar: zarAmount.optional(),
        totalRepayableZar: zarAmount.optional(),
      }),
      description:
        "One home loan (bond) offer from calculateHomeLoanOptions. The monthly total heroes, then the total cost of credit spotlights totalCostZar, with registration and transfer costs named as excluded. Field map: productId = offerId; provider = lender; name = product; monthlyZar = monthlyTotalZar; highlight = highlight when present. Copy annualRatePct, monthlyFeeZar, totalCostZar, totalRepayableZar and withinBudget exactly when the row carries them; omit any field it does not. finePrintCatch is REQUIRED and shown as an amber callout. Copy impactZar, impactLabel, nextActionLabel and categoryChip exactly when the row carries them; omit any field it does not. Shortlist is built in.",
    },
    AnnualCostCard: {
      props: z.object({
        productId: z.string().max(80),
        category: z.enum(["medical", "insurance", "credit"]),
        provider: z.string().max(60),
        name: z.string().max(80),
        monthlyPremiumZar: zarAmount,
        annualPremiumZar: zarAmount,
        annualShortfallZar: zarAmount,
        annualTotalZar: zarAmount,
        highlight: z.string().max(120).optional(),
        finePrintCatch: z.string().max(300),
        rank: z.number().int().min(1).optional(),
        withinBudget: z.boolean().optional(),
        tier: z.enum(["hospital-only", "saver", "comprehensive"]).optional(),
        gpCoverPct: z.number().min(0).max(100).optional(),
        specialistCoverPct: z.number().min(0).max(100).optional(),
        dayClinicCoverPct: z.number().min(0).max(100).optional(),
        admissionCoverPct: z.number().min(0).max(100).optional(),
        chronicMedsCoverPct: z.number().min(0).max(100).optional(),
        lateJoinerPenaltyPct: z.number().min(0).max(100).optional(),
        lateJoinerPenaltyZar: zarAmount.optional(),
        gpCopayZar: zarAmount.optional(),
        specialistCopayZar: zarAmount.optional(),
        admissionCopayZar: zarAmount.optional(),
        dayToDayNote: z.string().min(1).max(120).optional(),
        waitingPeriodNote: z.string().min(1).max(200).optional(),
      }),
      description:
        "One plan priced over twelve months from planMedicalYear. Field map: productId = planId, provider = scheme, name = plan, monthlyPremiumZar = monthlyPremiumZar, annualPremiumZar = annualPremiumZar, annualShortfallZar = annualShortfallZar, annualTotalZar = annualTotalZar. Copy withinBudget, tier, lateJoinerPenaltyPct, lateJoinerPenaltyZar, gpCopayZar, specialistCopayZar, admissionCopayZar and the five cover shares (gpCoverPct, specialistCoverPct, dayClinicCoverPct, admissionCoverPct, chronicMedsCoverPct) exactly when the row carries them. annualTotalZar is the hero figure. finePrintCatch is REQUIRED and shown as an amber callout. Shortlist is built in and locks monthlyPremiumZar.",
    },
    ScenarioSimulatorCard: {
      props: z.object({
        plan: z.string().max(120),
        scenario: z.string().max(80),
        typicalCostZar: zarAmount,
        medicalAidPaysZar: zarAmount,
        outOfPocketZar: zarAmount,
        outOfPocketSharePct: z.number().min(0).max(100).optional(),
        caveat: z.string().max(300),
      }),
      description:
        "Out-of-pocket result from simulateOutOfPocket. plan = plan, scenario = scenario, caveat = caveat (copy as returned; it states the figures are benchmarks), outOfPocketZar = coPaymentZar, and outOfPocketSharePct when returned. The same result also carries annualShortfallZar for the Expected annual gap MetricCard.",
    },
    ActionButton: {
      props: z.object({
        label: z.string().max(40),
        category: z.enum(["medical", "insurance", "credit"]),
        productId: z.string().max(80),
        productName: z.string().max(120),
        provider: z.string().max(60),
        monthlyZar: zarAmount,
        finePrintCatch: z.string().max(300),
        variant: z.enum(["primary", "secondary"]).optional(),
      }),
      description:
        "Call-to-action that opens the offer detail drawer for one product. Use only with values from a tool result. finePrintCatch is REQUIRED and must be copied exactly from the same rate-table row, so the drawer can never claim there is no catch.",
    },
    IntakeCard: {
      props: z.object({
        title: z.string().max(80),
        intro: z.string().max(200).optional(),
        fields: z.array(z.enum(FIELD_IDS)).min(1).max(8),
        submitLabel: z.string().max(40),
      }),
      description:
        "Collects details from the person before a quote can be priced: one question per step, then a review and submit. It contains no figures and is not a quote, so never put ZAR amounts, premiums, estimates or tool results in it. fields lists only the intake field ids this question still needs, from dateOfBirth, adults, children, childAges, creditableCoverYears, monthlyIncome, chronicSpend, province, selfEmployed, sumInsured, loanAmount, loanTerm, cardBalance, cardPayment, cardLimit (1 to 8): a value the person already stated in their message is never listed again. childAges appears only as a follow-up step when there is at least one child. creditableCoverYears is asked only for a medical question and only estimates a late-joiner penalty. dateOfBirth feeds insurance age and, for medical, the late-joiner penalty only; medical schemes are community rated and may not charge more for an older member. Emit it alone, with no product card in the same turn.",
    },
    CompareTableCard: {
      props: z.object({
        title: z.string().max(80).optional(),
        category: z.enum(["medical", "insurance", "credit"]),
        productIds: z.array(z.string().max(80)).min(2).max(4),
        differencesOnly: z.boolean().optional(),
      }),
      description:
        "Attribute-by-attribute comparison of two to four offers already priced in this turn: productIds are their planId/offerId values, in the order to show, and category is their shared category. The table itself is built from the rate rows, so it carries no figures of its own: never put amounts in it. differencesOnly defaults to true and hides attributes every offer shares. Emit it after the comparison cards, never instead of them.",
    },
    CaveatsCard: {
      props: z.object({
        title: z.string().max(60).optional(),
        items: z.array(z.string().max(300)).min(1).max(6),
      }),
      description:
        "The assumptions and caveats a tool returned for this turn, copied exactly, one string per item, at most six. items must be verbatim strings from a tool result's assumptions or caveats array; never write, shorten or invent one. Emit it once per turn, after the priced cards, when the turn priced something.",
    },
    QuoteCheckCard: {
      props: z.object({
        productId: z.string().max(80),
        category: z.enum(["medical", "insurance", "credit"]),
      }),
      description:
        "A checkable 'Before you choose' list for one priced card: productId is that card's planId or offerId from this turn and category is its category. The questions are derived by the app from the rate table's declared gaps for that product, so never put questions, figures or any other text in this card. Emit it once, after the priced cards, only when the person asks what to confirm or check before choosing.",
    },
    ChartCard: {
      props: z.object({
        title: z.string().max(80).optional(),
        subtitle: z.string().max(200).optional(),
        seriesLabel: z.string().max(120).optional(),
        points: z
          .array(
            z.object({
              label: z.string().max(40),
              valueZar: zarAmount,
            }),
          )
          .min(2)
          .max(36),
        caption: z.string().max(200).optional(),
        comparisonPoints: z
          .array(z.object({ label: z.string().max(40), valueZar: zarAmount }))
          .min(2)
          .max(36)
          .optional(),
        comparisonLabel: z.string().max(120).optional(),
      }),
      description:
        "A bar chart of a balance over time, from a tool result's balanceTrend array (personal loan, credit card and home loan results). Copy points exactly: label = point label, valueZar = point balanceZar. At most 36 points: when a trend is longer, choose evenly spaced returned points, never interpolate or compute new ones. For a home loan, also copy balanceTrendRateUp into comparisonPoints with comparisonLabel naming the +2% scenario, so the chart shows both paths. Emit one per turn, after the cards for that loan, for the rank 1 option. Never chart a figure the tools did not return as a trend.",
    },
    RefineButton: {
      props: z.object({
        label: z.string().max(60),
        promptText: z.string().max(300),
        variant: z.enum(["primary", "secondary"]).optional(),
      }),
      description:
        "A follow-up that sends promptText as the person's next message when pressed (the refineQuery action). promptText asks the closest tool a natural next question, such as simulating a scenario on this plan or re-pricing with a lower excess; it must contain no figure the tools in this turn did not return. Emit at most three, after the answer and outside any SectionGrid. Bind press to the refineQuery action with the same promptText.",
    },
    MicroToolCard: {
      props: z.object({
        planA: z.string().max(80),
        planB: z.string().max(80),
      }),
      description:
        "An interactive GP-visit cost explorer comparing two medical plans. planA and planB are plan ids from a prior searchMedicalPlans result. Figures come from the engine, not the model.",
    },
    UnavailableCard: {
      props: z.object({
        title: z.string().max(60),
        reason: z.string().max(220),
        canStill: z.string().max(220).optional(),
        nextStep: z.string().max(80).optional(),
      }),
      description:
        "Use only when the data or a tool cannot answer the question. State the gap plainly in reason, never invent a figure, and put what can still be done in canStill. nextStep is one short line on where to go from here. It is not for a failed run; a stopped or broken turn is reported by the app, not by this card.",
    },
  },
  actions: {
    refineQuery: {
      params: z.object({ promptText: z.string().min(1).max(300) }),
      description:
        "Send promptText as the person's next message. Carries no figures of its own; any amount in promptText must come from a tool result in the turn that emitted it.",
    },
    runScenario: {
      params: z.object({
        planId: z.string().max(80),
        planName: z.string().min(1).max(120),
        scenario: z.enum([
          "gp_visit",
          "specialist",
          "day_surgery",
          "hospital_admission",
          "chronic_medication",
        ]),
      }),
      description:
        "Ask what one healthcare scenario would cost out of pocket on one named plan from this turn. The plan is named by the person-facing planName; no amounts are carried.",
    },
  },
});
