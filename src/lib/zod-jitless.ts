/**
 * Production pages ship a CSP without 'unsafe-eval' (see src/proxy.ts). zod v4
 * decides whether it may JIT-compile a validator by probing `Function("")`,
 * and a strict CSP reports that caught attempt as a securitypolicyviolation:
 * Firefox logs it to the console, which tripped the "renders under the page
 * security policy" e2e check on every page that validates input in the
 * browser (/app, /renewal, /partner). `jitless` is zod's own switch for
 * environments that disallow eval (zod/v4/core/util.js: "Skip the probe under
 * `jitless`: strict CSPs report the caught `new Function` as a
 * `securitypolicyviolation` even though the throw is swallowed"). Validators
 * stay interpreted and the page never attempts eval.
 *
 * Import this module for its side effect ahead of `zod`, and ahead of any
 * browser-bundled module that builds zod schemas when it is evaluated (`ai`,
 * `@ai-sdk/*`, `@json-render/*` define schemas at module load, so the config
 * must run before those modules evaluate). The guard leaves the server alone:
 * modules shared with a server route keep zod's default JIT there, because
 * only the browser runs under the strict CSP. The e2e "renders under the page
 * security policy" check in tests/e2e/public-routes.spec.ts guards the browser
 * ordering in Firefox.
 */
import { z } from "zod";

if (typeof window !== "undefined") z.config({ jitless: true });
