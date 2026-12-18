import {
  householdOptions,
  sumHouseholdParts,
  type HouseholdPart,
  type HouseholdResult,
} from "./engine/household";
import { householdSchema } from "./inputs";

type HouseholdBaseline = Pick<
  HouseholdResult,
  "parts" | "unpriced" | "monthlyTotalZar" | "annualTotalZar"
> & { inputs: { monthlyBudgetZar: number } };

type Category = HouseholdPart["category"];
export type HouseholdChoices = Partial<Record<Category, string>>;

export function prepareHouseholdSwitches(original: HouseholdBaseline) {
  const parsed = householdSchema.safeParse(original.inputs);
  if (!parsed.success) return { status: "missing-inputs" } as const;

  const { options, unpriced } = householdOptions(parsed.data);
  const first = Object.values(options).flatMap(([part]) => (part ? [part] : []));
  const totals = sumHouseholdParts(first, parsed.data.monthlyBudgetZar);
  // A saved turn can predate the tables shipped to this device. Do not mix its
  // original totals with a different set of rates or silently price an unpriced item.
  const same =
    first.length === original.parts.length &&
    first.every((part) =>
      original.parts.some(
        (row) =>
          row.category === part.category &&
          row.productId === part.productId &&
          row.provider === part.provider &&
          row.name === part.name &&
          row.monthlyZar === part.monthlyZar &&
          row.annualZar === part.annualZar &&
          row.finePrintCatch.trim() === part.finePrintCatch.trim(),
      ),
    ) &&
    unpriced.length === original.unpriced.length &&
    unpriced.every(({ category, reason }) =>
      original.unpriced.some((row) => row.category === category && row.reason === reason),
    ) &&
    totals.monthlyTotalZar === original.monthlyTotalZar &&
    totals.annualTotalZar === original.annualTotalZar;

  if (!same) return { status: "different-baseline" } as const;
  if (!Object.values(options).some((rows) => rows.length > 1)) {
    return { status: "no-alternatives" } as const;
  }
  return { status: "ready", options } as const;
}

export function householdSelection(
  original: HouseholdBaseline,
  options: Record<Category, HouseholdPart[]>,
  choices: HouseholdChoices,
) {
  // A selection replaces an existing line, not a missing or unrequested product.
  const parts = original.parts.map((part) => {
    const chosenId = choices[part.category];
    return options[part.category].find((row) => row.productId === chosenId) ?? part;
  });
  return { parts, ...sumHouseholdParts(parts, original.inputs.monthlyBudgetZar) };
}
