/**
 * Share role system for TrueQuote advisor/broker projections.
 *
 * Pi Roam lesson applied: the same session renders differently for each role.
 * An Applicant sees the full comparison desk with locking. An Advisor gets a
 * provenance-first projection (rate card and effective date above the catch),
 * with locking disabled and the AuditFeed expanded by default. A read-only
 * viewer sees the deck but cannot interact with it.
 *
 * Usage:
 *   const role = parseShareRole(searchParams.get("role"));
 *   // /partner?id={chatId}&role=advisor
 */

export type ShareRole = "applicant" | "advisor" | "read-only";

const VALID_ROLES = new Set<ShareRole>(["applicant", "advisor", "read-only"]);

/** Parse a role string from a URL parameter, defaulting to "read-only" for unknown values. */
export function parseShareRole(raw: string | null | undefined): ShareRole {
  if (raw && VALID_ROLES.has(raw as ShareRole)) return raw as ShareRole;
  return "read-only";
}

/** Returns true when this role can lock/shortlist a quote. */
export function canLockQuote(role: ShareRole): boolean {
  return role === "applicant";
}

/** Returns true when this role should see the AuditFeed expanded by default. */
export function auditFeedExpanded(role: ShareRole): boolean {
  return role === "advisor";
}

/** Returns true when provenance (rate card, effective date) renders above the catch. */
export function provenanceFirst(role: ShareRole): boolean {
  return role === "advisor";
}

/**
 * Human-readable label for the role indicator shown in the share view header.
 * Advisors see the applicant's name or "Client" if unavailable.
 */
export const ROLE_LABELS: Record<ShareRole, string> = {
  applicant: "Your comparison",
  advisor: "Advisor view",
  "read-only": "Shared comparison",
};

/**
 * Encode a share config into a URL-safe string for the /partner route.
 * Example: /partner?id=abc123&role=advisor
 */
export function shareUrl(chatId: string, role: ShareRole = "read-only"): string {
  const params = new URLSearchParams({ id: chatId, role });
  return `/partner?${params.toString()}`;
}
