import fixture from "../tests/fixtures/insurance/nedbank-quote.json" with { type: "json" };
import { guideShapes } from "../tests/fixtures/insurance/guide-shapes.ts";
import { reviewGuide } from "../src/lib/insurers/contracts/nedbank-guide.ts";
import { reviewEvidence } from "../src/lib/insurers/contracts/review.ts";
import { batched, example } from "../tests/fixtures/insurance/scripted.ts";
import { rehearse } from "../src/lib/insurers/rehearsal/workflow.ts";
import { OperationJournal } from "../src/lib/insurers/rehearsal/journal.ts";

async function intake() {
  const chunks = [];
  let size = 0;
  for await (const bytes of process.stdin) {
    size += bytes.length;
    if (size > 262144) throw Error();
    chunks.push(bytes);
  }
  const raw = new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks));
  const review = reviewEvidence(raw);
  console.log(JSON.stringify(review));
  if (review.status !== "requires_review") process.exitCode = 1;
}
async function replay() {
  const review = reviewGuide(guideShapes, fixture);
  console.log(JSON.stringify(review));
  if (review.status !== "example_matched") throw Error();
  const journal = new OperationJournal();
  try {
    const input = example("car", "car", "building");
    const { adapter } = batched(input, "batch");
    const now = () => 20;
    const lost = await rehearse(input, adapter, journal, { now });
    const recovered = await rehearse(input, adapter, journal, { now, recover: true });
    console.log(JSON.stringify({ lost, recovered }));
    if (
      lost.reason !== "outcome_unknown" ||
      recovered.reason !== "passed" ||
      recovered.lookups !== 2 ||
      recovered.writes !== 2
    )
      throw Error();
  } finally {
    journal.close();
  }
}

try {
  if (
    !process.allowedNodeEnvironmentFlags.has("--allow-net") ||
    !process.permission ||
    process.permission.has("net") ||
    process.permission.has("fs.write")
  )
    throw Error();
  if (process.argv.length === 3 && process.argv[2] === "--review") await intake();
  else if (process.argv.length === 2) await replay();
  else throw Error();
} catch {
  console.error(
    "Offline contract check failed. Use pnpm insurance:contracts on Node 26 with optional --review and a bounded JSON envelope on stdin.",
  );
  process.exitCode = 1;
}
