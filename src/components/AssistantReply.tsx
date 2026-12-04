"use client";

import type { UIMessage } from "ai";
import { JSONUIProvider, Renderer, buildSpecFromParts, getTextFromParts } from "@json-render/react";
import { registry } from "@/components/registry";
import { ResultSkeleton } from "@/components/cards/ResultSkeleton";
import { LiveTuner } from "@/components/live/LiveTuner";
import { VerificationStrip } from "@/components/VerificationStrip";
import { VerifiedScope } from "@/components/verify-context";
import type { Profile } from "@/lib/profile";
import { readableText } from "@/lib/reply-text";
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

  // Only products with a failing finding are blocked, never a whole category.
  const blocked = new Set<string>();
  for (const error of report?.errors ?? []) {
    if (error.productId) blocked.add(error.productId);
  }

  // The server records this turn and its timing from the same stream; the browser only
  // renders the finding, so a reload or a second tab cannot rewrite the record.
  return (
    <article className="flex flex-col gap-4">
      {text && <p className="max-w-[62ch] text-body text-pretty text-ink/90">{text}</p>}
      {spec && checkable && (
        <VerifiedScope blocked={blocked} turnId={message.id}>
          <JSONUIProvider registry={registry} initialState={spec.state}>
            <Renderer spec={spec} registry={registry} loading={streaming} />
          </JSONUIProvider>
        </VerifiedScope>
      )}
      {report && <VerificationStrip report={report} />}
      <LiveTuner message={message} profile={profile} />
      {(!spec || !checkable) && streaming && <ResultSkeleton />}
    </article>
  );
}
