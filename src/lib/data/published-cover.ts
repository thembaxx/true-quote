// Public retail schedules only. Preserve missing bands rather than extrapolating.
// Affinity Funeral, brochure V1.0.2027, page 1.
export const affinity = {
  provider: "Affinity Funeral",
  version: "2027",
  url: "https://www.affinityfuneral.co.za/wp-content/uploads/2026/11/Affinity-Funeral-Brochure-A4-2027-ALL30.11.2026-14h03.pdf#page=1",
  // Age at entry: 18-39, 40-59, 60-69, 70-74.
  bands: [
    { benefit: 10000, monthly: [101, 159, 207, 308] },
    { benefit: 20000, monthly: [181, 239, 351, null] },
    { benefit: 30000, monthly: [255, 330, 479, null] },
    { benefit: 50000, monthly: [420, 521, null, null] },
  ],
  extra: { monthly: 65, benefit: 10000, minAge: 15 },
  condition:
    "Natural death has a six-month wait, suicide a twelve-month wait. Accident cover for the main member starts with the first premium.",
} as const;

// Stratum Benefits, section 5 of the 2026 individual offer form, page 2.
// Columns are in age order for individual then family, based on oldest at inception.
export const stratum = {
  provider: "Stratum Benefits",
  version: "2026",
  url: "https://www.stratumbenefits.co.za/wp-content/uploads/2026/01/2026-Individual-Gap-Cover-Client-Offer-Form.pdf#page=2",
  benefits:
    "https://www.stratumbenefits.co.za/wp-content/uploads/2025/11/2026-Compact300-Meridian400-Elite500-Overview.pdf",
  limit: 219845,
  condition:
    "New cover usually has a three-month wait, twelve months for pre-existing conditions. Some procedures have limited payouts for ten months. Confirm switching terms and exclusions.",
  plans: [
    {
      name: "Compact 300",
      individual: [363, 363, 692],
      family: [439, 439, 692],
      gap: 300,
      coPay: "R20 000 per policy",
    },
    {
      name: "Meridian 400",
      individual: [275, 352, 768],
      family: [352, 352, 768],
      gap: 400,
      coPay: "In hospital, subject to overall limit",
    },
    {
      name: "Elite 500",
      individual: [529, 529, 858],
      family: [650, 650, 1049],
      gap: 500,
      coPay: "Subject to overall limit",
    },
  ],
} as const;
