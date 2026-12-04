"use client";

import type { UIMessage } from "ai";
import { Renderer, buildSpecFromParts, getTextFromParts } from "@json-render/react";
import { registry } from "@/components/registry";
import { ResultSkeleton } from "@/components/cards/ResultSkeleton";
import { LiveTuner } from "@/components/live/LiveTuner";
import { VerificationStrip } from "@/components/VerificationStrip";
import type { Profile } from "@/lib/profile";
import { verifySpec } from "@/lib/verify/grounding";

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
  const text = getTextFromParts(message.parts);
  const spec = buildSpecFromParts(message.parts);
  // A half-streamed spec reads as missing figures, so only a finished turn is checked.
  const report = spec && !streaming ? verifySpec(spec, message.parts) : null;

  return (
    <article className="flex flex-col gap-4">
      {text && <p className="max-w-[62ch] text-body text-pretty text-ink/90">{text}</p>}
      {spec && <Renderer spec={spec} registry={registry} loading={streaming} />}
      {report && <VerificationStrip report={report} />}
      <LiveTuner message={message} profile={profile} />
      {!spec && streaming && <ResultSkeleton />}
    </article>
  );
}
