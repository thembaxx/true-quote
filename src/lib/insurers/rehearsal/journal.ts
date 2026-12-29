import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

// Only canonical, schema-parsed simulation data is fingerprinted. Keep raw
// responses and partner identifiers out of the restart journal.
function digest(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
export class OperationJournal {
  private db: DatabaseSync;
  constructor(file = ":memory:") {
    this.db = new DatabaseSync(file);
    this.db.exec(`PRAGMA busy_timeout=2000;
 CREATE TABLE IF NOT EXISTS runs(id TEXT PRIMARY KEY, scenario TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS operations(id TEXT PRIMARY KEY, result TEXT);`);
  }
  bind(id: string, scenario: unknown, recover: boolean) {
    const run = digest(id),
      fingerprint = digest(scenario);
    if (!recover) this.db.prepare("INSERT OR IGNORE INTO runs VALUES (?,?)").run(run, fingerprint);
    return (
      this.db.prepare("SELECT scenario FROM runs WHERE id=?").get(run)?.scenario === fingerprint
    );
  }
  // Atomic insert commits before dispatch. Even a process crash leaves the
  // operation reserved until read-only recovery confirms what happened.
  reserve(run: string, index: number) {
    const id = digest([run, index]);
    const fresh =
      this.db.prepare("INSERT OR IGNORE INTO operations VALUES (?,NULL)").run(id).changes === 1;
    return { id, fresh };
  }
  // One immutable policy per issuing entity, reference and revision, even
  // when observed again via another run or distribution partner.
  observe(issuer: string, reference: string, revision: string, policy: unknown) {
    const id = digest(["observation", issuer, reference, revision]);
    return this.remember(id, policy);
  }
  bindMapping(operation: string, bindings: unknown) {
    return this.remember(digest(["mapping", operation]), bindings);
  }
  private remember(id: string, policy: unknown) {
    this.db.prepare("INSERT OR IGNORE INTO operations VALUES (?,NULL)").run(id);
    return this.confirm(id, policy);
  }
  confirm(id: string, response: unknown) {
    const result = digest(response);
    this.db.prepare("UPDATE operations SET result=? WHERE id=? AND result IS NULL").run(result, id);
    return this.db.prepare("SELECT result FROM operations WHERE id=?").get(id)?.result === result;
  }
  close() {
    this.db.close();
  }
}
