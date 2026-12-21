/**
 * Assembled catalog from vertical fragments.
 *
 * Pi Roam lesson applied: lazy spec modules load domain UI rules on demand.
 * The vertical fragments (medical, insurance, credit) are split into separate
 * files so bundlers can tree-shake them. This index re-assembles the full
 * catalog for the server route (which needs all verticals) and for the client
 * registry (which loads all fragments eagerly on first comparison).
 *
 * Future work: load vertical fragments lazily on the client via dynamic import
 * keyed by the category returned from toolsForText(). That work belongs in
 * registry.tsx once the vertical fragment boundaries are stable.
 */

export { zarAmount, pctAmount, offerCardBase, sharedComponents, sharedActions } from "./shared";
export { medicalComponents } from "./medical";
export { insuranceComponents } from "./insurance";
export { creditComponents } from "./credit";
