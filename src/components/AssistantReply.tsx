"use client";

import type { UIMessage } from "ai";
import { JSONUIProvider, Renderer, buildSpecFromParts, getTextFromParts } from "@json-render/react";
import { registry } from "@/components/registry";
import { ResultSkeleton } from "@/components/cards/ResultSkeleton";
import { UnderwritingAuditFeed } from "@/components/UnderwritingAuditFeed";
import { LiveTuner } from "@/components/live/LiveTuner";
import { VerificationStrip } from "@/components/VerificationStrip";
import { StreamingScope } from "@/components/streaming-context";
import { VerifiedScope } from "@/components/verify-context";
import type { Profile } from "@/lib/profile";
import { readableText } from "@/lib/reply-text";
import { keepMoneyTogether } from "@/lib/keep-money";
import { specIsCheckable, verifySpec } from "@/lib/verify/grounding";

/** One assistant turn: optional prose plus the generative UI spec streamed for it. */
export function AssistantReply({
  message,
  streaming,
  profile,
}: {
  message: UIMessage;
  streaming: boolean;
  profile: Profile;
}) {
  const text = readableText(getTextFromParts(message.parts));
  const spec = buildSpecFromParts(message.parts);
  // A spec that resolves its own values in the browser cannot be traced, so it is reported
  // and left unrendered rather than shown as though the rate table had backed it.
  const checkable = specIsCheckable(spec);
  // A half-streamed spec reads as missing figures, so only a finished turn is checked.
  const report = spec && !streaming ? verifySpec(spec, message.parts) : null;

  // The server refuses a turn that fails the check, so the UI must not leave a
  // valid-looking card live. Warnings can stay scoped to their product; errors
  // block every lock on the turn.
  const blocked = new Set<string>();
  if (report && !report.ok) blocked.add("*");
  for (const error of report?.errors ?? []) {
    if (error.productId) blocked.add(error.productId);
  }

  // The server records this turn and its timing from the same stream; the browser only
  // renders the finding, so a reload or a second tab cannot rewrite the record.
  return (
    <article className="flex flex-col gap-4">
      {text && (
        <p className="max-w-[62ch] text-body text-pretty text-ink/90">{keepMoneyTogether(text)}</p>
      )}
      {/* While the turn is still being priced, show the rate-table work instead of a spinner. A
          spec that cannot be checked falls back to the skeleton so it is never shown as a quote. */}
      {streaming && !spec && <UnderwritingAuditFeed message={message} />}
      {spec && checkable && (
        <VerifiedScope blocked={blocked} turnId={message.id}>
          <StreamingScope streaming={streaming}>
            <JSONUIProvider registry={registry} initialState={spec.state}>
              <Renderer spec={spec} registry={registry} loading={streaming} />
            </JSONUIProvider>
          </StreamingScope>
        </VerifiedScope>
      )}
      {report && <VerificationStrip report={report} />}
      <LiveTuner message={message} profile={profile} verified={report ? report.ok : true} />
      {streaming && spec && !checkable && <ResultSkeleton />}
    </article>
  );
}
