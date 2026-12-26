import "@/lib/zod-jitless";
import { defineCatalog } from "@json-render/core";
import { schema } from "@json-render/react/schema";

/**
 * Generative UI catalog.
 *
 * Pi Roam lesson applied: the catalog is split into vertical fragments
 * (src/lib/catalog/medical.ts, insurance.ts, credit.ts) so they can be
 * loaded on demand. This file assembles them into the single uiCatalog
 * the server route and registry still import — the public API is unchanged.
 *
 * Every prop maps 1:1 to a field returned by a tool in src/lib/tools.ts,
 * so the model copies values instead of computing them.
 */

import {
  sharedComponents,
  sharedActions,
  medicalComponents,
  insuranceComponents,
  creditComponents,
} from "@/lib/catalog/index";

export const uiCatalog = defineCatalog(schema, {
  components: {
    ...sharedComponents,
    ...medicalComponents,
    ...insuranceComponents,
    ...creditComponents,
  },
  actions: {
    ...sharedActions,
  },
});
