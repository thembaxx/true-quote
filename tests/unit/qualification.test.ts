import { expect, it } from "vitest";
import { qualificationGaps } from "@/lib/insurers/qualification";

const input = { partner: "nedbank", product: "car", scope: "standalone", references: {} };
it("keeps score sourcing, certificates and standalone evidence open even with a public fixture", () => {
  const report = qualificationGaps(input);
  expect(report).toMatchObject({
    status: "incomplete",
    missing: expect.arrayContaining([
      "certificate_process",
      "score_source_or_exemption",
      "standalone_example",
    ]),
  });
  if (report.status !== "incomplete") throw Error();
  const full = {
    ...input,
    references: Object.fromEntries(report.missing.map((k) => [k, "private-ref"])),
  };
  const ready = qualificationGaps(full);
  expect(ready).toMatchObject({ status: "requires_review", missing: [], displayEligible: false });
  expect(JSON.stringify(ready)).not.toContain("private-ref");
  expect(qualificationGaps({ ...full, scope: "bundle" })).toMatchObject({
    missing: ["bundle_terms"],
  });
});
it.each(["everything_insure", "briisk"])(
  "requires independent decisions for %s renter cover",
  (partner) => {
    expect(
      qualificationGaps({
        ...input,
        partner,
        product: "contents",
        references: { bundle_terms: "test" },
      }),
    ).toMatchObject({
      missing: expect.arrayContaining(["standalone_example", "independent_issuers"]),
    });
  },
);
it("rejects unsupported and contact fields", () => {
  expect(qualificationGaps({ ...input, email: "test" }).status).toBe("invalid_input");
  expect(qualificationGaps({ ...input, references: { approved: true } }).status).toBe(
    "invalid_input",
  );
});
