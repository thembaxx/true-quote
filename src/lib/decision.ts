/** The most recently finished answer, used to time the decision that follows it. */
export interface Evidence {
  turnId: string;
  at: number;
  ok: boolean;
}

let lastEvidence: Evidence | null = null;

export function markEvidence(evidence: Evidence): void {
  lastEvidence = evidence;
}

export function readEvidence(): Evidence | null {
  return lastEvidence;
}
