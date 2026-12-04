"use client";

import { useEffect, useRef } from "react";
import type { UIMessage } from "ai";
import { Renderer, buildSpecFromParts, getTextFromParts } from "@json-render/react";
import { registry } from "@/components/registry";
import { ResultSkeleton } from "@/components/cards/ResultSkeleton";
import { LiveTuner } from "@/components/live/LiveTuner";
import { VerificationStrip } from "@/components/VerificationStrip";
import { VerifiedScope } from "@/components/verify-context";
import { track } from "@/lib/client-events";
import { markEvidence } from "@/lib/decision";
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

  // Only products with a failing finding are blocked, never a whole category.
  const blocked = new Set<string>();
  for (const error of report?.errors ?? []) {
    if (error.productId) blocked.add(error.productId);
  }

  // One evidence marker and one signal per turn, so a remount cannot double count.
  const announced = useRef<string | null>(null);
  useEffect(() => {
    if (!report || announced.current === message.id) return;
    announced.current = message.id;
    markEvidence({ turnId: message.id, at: Date.now(), ok: report.ok });
    track({
      id: `turn:${message.id}`,
      name: "turn_end",
      turnId: message.id,
      turnOk: report.ok,
      figures: report.figures,
      traced: report.traced,
      calls: report.calls,
      errorCount: report.errors.length,
    });
  }, [report, message.id]);

  return (
    <article className="flex flex-col gap-4">
      {text && <p className="max-w-[62ch] text-body text-pretty text-ink/90">{text}</p>}
      {spec && (
        <VerifiedScope blocked={blocked} turnId={message.id}>
          <Renderer spec={spec} registry={registry} loading={streaming} />
        </VerifiedScope>
      )}
      {report && <VerificationStrip report={report} />}
      <LiveTuner message={message} profile={profile} />
      {!spec && streaming && <ResultSkeleton />}
    </article>
  );
}
