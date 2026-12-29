// Synthetic placeholders for documented field types. No usable risk,
// address, identity, reference-code selection or insurer pricing.
const placeholder = "test";
const excess = { value: placeholder, currency: "ZAR" };
const person = { dateOfBirth: placeholder, gender: placeholder };
const building = {
  coverType: placeholder,
  insuredValue: { value: 1, currency: "ZAR" },
  basicExcess: excess,
  riskAddress: {
    line1: placeholder,
    suburb: placeholder,
    province: placeholder,
    postalCode: placeholder,
  },
};
export const guideShapes = {
  referenceData: [
    "Marital status",
    "License Type Code",
    "Where does your car park?",
    "Voluntary excess",
    "Basic Excess For Motors",
    "Motor Colour",
    "Motor Body Types",
    "Titles",
    "Basic Excess For Buildings",
  ].map((key) => ({ key, values: [placeholder] })),
  application: {
    request: {
      referenceNumber: "test-request",
      policyHolder: person,
      scores: { propensityToClaim: 0, propensityToLapse: 0 },
    },
    response: { applicationReference: "test-application" },
  },
  buildings: { request: [building], response: { status: "success" } },
  motors: {
    request: [
      {
        ...building,
        make: placeholder,
        model: placeholder,
        "make-and-model-with-variant": placeholder,
        year: 2020,
        mmCode: placeholder,
        vehicleBodyType: placeholder,
        useOfVehicle: placeholder,
        parking: { daytime: placeholder, overnight: placeholder },
        voluntaryExcess: excess,
        noOfClaimFreeYears: 0,
        uninterruptedCoverDuration: 0,
        drivers: [
          {
            driver: { ...person, maritalStatus: placeholder },
            driverType: placeholder,
            driverRelation: placeholder,
            licenseCode: placeholder,
            licenseTypeCode: placeholder,
            licenseIssued: placeholder,
          },
        ],
      },
    ],
    response: { status: "success" },
  },
};
