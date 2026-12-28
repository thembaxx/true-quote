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

export interface CoverSource {
  provider: string;
  version: string;
  url: string;
  benefits?: string;
  condition: string;
}

// Family tier only. Pages have no effective year, so use the review date.
export const familySchedules = [
  {
    provider: "Ackermans",
    version: "Checked Dec 2026",
    url: "https://www.ackermans.co.za/pages/funeral-cover",
    condition:
      "Hollard family plan. Natural death requires six months, suicide twelve. Accident cover starts after the first premium. Child payouts vary by age.",
    through: [65],
    benefitsZar: [10000, 20000, 30000],
    monthlyZar: [[55, 95, 130]],
  },
  {
    provider: "Tshireletso",
    version: "Checked Dec 2026",
    url: "https://www.tshireletso-insure.co.za/products/family/",
    condition:
      "Natural death has a six-month wait, suicide twelve months. Accident cover starts after the first premium. Younger children may receive less.",
    through: [30, 44, 54, 64],
    benefitsZar: [5000, 10000, 15000, 20000, 30000],
    monthlyZar: [
      [47, 76, 105, 137, 171],
      [73, 123, 165, 213, 275],
      [83, 129, 173, 215, 314],
      [95, 170, 238, 316, 481],
    ],
  },
] as const;

export const stratum27 = {
  provider: "Stratum Benefits",
  version: "2027",
  url: "https://www.stratumbenefits.co.za/wp-content/uploads/2026/10/2027_Individual-Gap-Cover-Client-Offer-Form.pdf#page=2",
  benefits:
    "https://www.stratumbenefits.co.za/wp-content/uploads/2026/10/2027-Individual-Gap-Cover-Product-Range-Brochure-Single-page-view.pdf",
  condition:
    "A three-month general wait and twelve months for pre-existing conditions can apply. Some procedures pay only 20% of the approved amount in the first ten months.",
  limit: 226880,
  plans: [
    {
      name: "Compact 300",
      individual: [397, 397, 758],
      family: [481, 481, 758],
      gap: 300,
      coPay: "R22 000 per policy",
    },
    {
      name: "Meridian 400",
      individual: [301, 385, 841],
      family: [385, 385, 841],
      gap: 400,
      coPay: "In hospital, subject to overall limit",
    },
    {
      name: "Elite 500",
      individual: [579, 579, 940],
      family: [712, 712, 1149],
      gap: 500,
      coPay: "Subject to overall limit",
    },
  ],
} as const;

export const sirago = {
  provider: "Sirago",
  version: "2027",
  url: "https://www.sirago.co.za/wp-content/uploads/2026/10/Comparison-Table_2027.pdf",
  benefits: "https://www.sirago.co.za/gap-cover-information/",
  condition:
    "Three months for general claims except accidents, ten for pre-existing conditions. Specific procedures have separate waits. The annual limit shown starts on 1 April 2027.",
  plans: [
    {
      name: "Plus",
      individual: [550, 860],
      family: [720, 1050],
      penalty: "One claim up to R18 500",
    },
    {
      name: "Ultimate",
      individual: [694, 1050],
      family: [844, 1250],
      penalty: "Two claims up to R18 500 each",
    },
  ],
} as const;

export const turnberry = {
  provider: "Turnberry",
  version: "2027",
  url: "https://turnberry.co.za/2027/dynamic/",
  benefits: "https://turnberry.co.za/2027/what-is-a-waiting-period/",
  condition:
    "Three months for general claims except accidents. Specific conditions can have waits of up to twelve months. Pregnancy and childbirth have a ten-month wait.",
  // Rows are oldest insured age. Columns are zero to four dependants.
  through: [29, 49, 64, 125],
  monthlyZar: [
    [190, 350, 545, 655, 765],
    [350, 500, 660, 790, 900],
    [420, 540, 675, 830, 985],
    [660, 830, 1024, 1200, 1380],
  ],
} as const;
