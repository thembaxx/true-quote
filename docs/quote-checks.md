# Adding a QuoteDesk comparison

The desk supports two paths. Existing tools return offers that the server can verify for shortlisting. A quote check runs on the device when the user wants to examine agreement terms or a dated public schedule. Its results can be saved as snapshots. They do not carry a decision credential or inherit evidence from another turn.

## Adding a quote check

1. Add a typed entry in `src/lib/quote-products.ts`. Give it an intent pattern, search terms, category, calculation family and source. The desk and product picker use the same definition. Pick an icon in `ProductPicker.tsx`.
2. For a new family, define the fields and calculator in `src/lib/engine/quote-check.ts`. Return integer cents, a time basis for every amount, a mandatory condition and a comparison basis. The monthly shelf currently accepts monthly primary amounts only. Keep cash at signing, a final payment and total cost distinct. Never substitute zero for a missing charge.
3. Put published schedules and their source links in `src/lib/data/published-cover.ts`. Check the exact column and age boundaries against the PDF, including blank cells. Record the source version below. If no schedule exists, ask for the actual agreement terms or explain the gap.
4. In `QuoteCheck.tsx` provide guidance and source attribution. The component uses the existing buttons, type and conversation spacing. Keep provider terms ahead of the first amount. Never send a local check through the model to obtain prices.
5. Test the route, adjacent product exclusions, exact schedule cells, validation, rounding and comparison groups. Exercise the form, edit, save and reload flows in the browser. Run `pnpm check` and `pnpm typecheck`.

## Evidence and scope

The session keeps the confirmed input fields and recalculates when restored. A new calculation gets an opaque run ID. Only alternatives within the same run and basis share a ranking. The shelf retains a snapshot and the source label. No applicant ages, balances or settlement details are encoded in the product ID. Historical saved rows continue to use their original IDs.

Vehicle finance uses a fixed nominal rate, equal monthly intervals, a residual payable alongside the last instalment, and separately paid fees. Consolidation uses level payments and compares remaining cash flows, with exact settlement funding and no additional cash. Both depend on the user's confirmed terms. Neither calculator determines eligibility or supplies lender pricing.

## Source review on 28 December 2026

The following SHA-256 values identify the provider PDFs used to check the tables. Check for a replacement document and compare the actual data before updating the version or the digest. Published editions remain dated snapshots.

| Provider document                                                                                                                                    | Location                                                     | SHA-256                                                            |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------ |
| [Affinity Funeral V1.0.2027](https://www.affinityfuneral.co.za/wp-content/uploads/2026/11/Affinity-Funeral-Brochure-A4-2027-ALL30.11.2026-14h03.pdf) | Page 1, main and extended family tables                      | `64ECB2A6EB079BD831573F20173A6ACDCFD74DA1A667D034F3B182C2C20DF8E0` |
| [Stratum 2026 individual offer form](https://www.stratumbenefits.co.za/wp-content/uploads/2026/01/2026-Individual-Gap-Cover-Client-Offer-Form.pdf)   | Page 2, sections 5 and 7                                     | `332EF6F5902967D853C8DEAD3EF12A450F6C2E144C031AA2E9B50DA32EF9ED2C` |
| [Stratum 2026 benefits overview](https://www.stratumbenefits.co.za/wp-content/uploads/2025/11/2026-Compact300-Meridian400-Elite500-Overview.pdf)     | Page 1, overall limit, gap benefit and admission co-payments | `4860EC1624EBEB09B916F9BD73C747941834AEA32A6FEFE3B7AEB2E08B3C0CB6` |

## Additional provider checks on 28 December 2026

| Schedule                                                                                                                                                    | What was verified                                                                                                              | Source fingerprint or review method                                        |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| [Ackermans](https://www.ackermans.co.za/pages/funeral-cover)                                                                                                | Family plan, entry ages 18 to 65, main and partner payouts, waits                                                              | Checked the three family columns separately from the single-parent table   |
| [Tshireletso](https://www.tshireletso-insure.co.za/products/family/)                                                                                        | Family plan, four entry-age bands and five benefits                                                                            | Selected each age band in a browser and recorded all five monthly premiums |
| [Stratum 2027 offer form](https://www.stratumbenefits.co.za/wp-content/uploads/2026/10/2027_Individual-Gap-Cover-Client-Offer-Form.pdf#page=2)              | Section 5, oldest insured person at inception, three plan columns                                                              | `91D5480A0A873D07C8DD1AA5C2592B6D818F0D14162194FFDBD56D315EA79E4B`         |
| [Stratum 2027 brochure](https://www.stratumbenefits.co.za/wp-content/uploads/2026/10/2027-Individual-Gap-Cover-Product-Range-Brochure-Single-page-view.pdf) | Benefit overview, limits and waiting periods                                                                                   | `1141525F618221C7512524C53BB75E846B8C93F10D3741371A71627AB2E3F08E`         |
| [Sirago 2027](https://www.sirago.co.za/wp-content/uploads/2026/10/Comparison-Table_2027.pdf)                                                                | Plus and Ultimate, [policyholder age and waiting periods](https://www.sirago.co.za/gap-cover-information/), April limit change | `FAEF722E9DAD9ED9F54AD1FD1CB9B7017C118592E49C2B6B4C6644C79FC0BD2A`         |
| [Turnberry Dynamic 2027](https://turnberry.co.za/2027/dynamic/)                                                                                             | Oldest person and zero to four dependants, [waiting periods](https://turnberry.co.za/2027/what-is-a-waiting-period/)           | Checked all 20 cells in the VAT-inclusive table                            |

The funeral pages without a stated edition carry a review date. They are snapshots, with no guarantee of future pricing. Only Affinity has a verified extended-family calculation in this set. Gap comparisons keep the 2026 archive separate from the 2027 tables. Benefit percentages may refer to different bases. Compare the actual policy wording before deciding.

The [pricing audit](verified-pricing-audit.md) covers the remaining illustrative datasets and the evidence required to replace them.
