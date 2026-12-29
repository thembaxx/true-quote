import { z } from "zod";
import { createHash } from "node:crypto";
import { reconcileNedbank } from "../nedbank";

// Observed documentation shapes only. These are neither a transport nor an
// assertion of which fields the bank requires. Keep the examples sanitised.
const text = z.string().min(1).max(128);
const person = { dateOfBirth: text, gender: text };
const selection = z.strictObject({ value: text, currency: z.literal("ZAR") });
const property = {
  coverType: text,
  insuredValue: z.strictObject({ value: z.number().positive(), currency: z.literal("ZAR") }),
  basicExcess: selection,
  riskAddress: z.strictObject({ line1: text, suburb: text, province: text, postalCode: text }),
};
const ack = z.strictObject({ status: z.literal("success") });
const building = z.strictObject(property);
const motor = building.extend({
  make: text,
  model: text,
  "make-and-model-with-variant": text,
  year: z.number().int(),
  mmCode: text,
  vehicleBodyType: text,
  useOfVehicle: text,
  parking: z.strictObject({ daytime: text, overnight: text }),
  voluntaryExcess: selection,
  noOfClaimFreeYears: z.number().int(),
  uninterruptedCoverDuration: z.number().int(),
  drivers: z
    .array(
      z.strictObject({
        driver: z.strictObject({ ...person, maritalStatus: text }),
        driverType: text,
        driverRelation: text,
        licenseCode: text,
        licenseTypeCode: text,
        licenseIssued: text,
      }),
    )
    .min(1),
});
const operations = z.strictObject({
  referenceData: z
    .array(z.strictObject({ key: text, values: z.array(text).min(1) }))
    .length(9)
    .refine((groups) => new Set(groups.map((g) => g.key)).size === 9),
  application: z.strictObject({
    request: z.strictObject({
      referenceNumber: text,
      policyHolder: z.strictObject(person),
      scores: z.strictObject({ propensityToClaim: z.number(), propensityToLapse: z.number() }),
    }),
    response: z.strictObject({ applicationReference: text }),
  }),
  motors: z.strictObject({ request: z.array(motor).min(1), response: ack }),
  buildings: z.strictObject({ request: z.array(building).min(1), response: ack }),
});

export function reviewGuide(shapes: unknown, fixture: unknown) {
  const safe = { source: "public_documentation", displayEligible: false, partnerValidated: false };
  const parsed = operations.safeParse(shapes);
  const file = z
    .strictObject({ source: text, section: text, checked: z.iso.date(), response: z.unknown() })
    .safeParse(fixture);
  if (!parsed.success || !file.success) return { ...safe, status: "shape_drift" };
  // Pin the complete recorded observation, including metadata and individual
  // row amounts. An unchanged total alone cannot detect a component shift.
  if (
    createHash("sha256").update(JSON.stringify(fixture)).digest("hex") !==
    "ac5caa9139c6260cd4ec5d937770e70f87a82aee0639646bbdb18ea276dca627"
  )
    return { ...safe, status: "fixture_drift" };
  const receipt = reconcileNedbank(file.data.response, [
    { assetId: "vehicle", kind: "car", itemReference: "1" },
    { assetId: "structure", kind: "building", itemReference: "2" },
  ]);
  if (receipt.status !== "reconciled" || receipt.price.totalCents !== 64076)
    return { ...safe, status: "unreconciled" };
  return {
    ...safe,
    status: "example_matched",
    shapeChecks: Object.keys(parsed.data),
    receipt: "create_quote",
    missing: [
      "contract_edition",
      "standalone_example",
      "item_mapping",
      "independent_schedule",
      ...receipt.missing,
    ],
  };
}
