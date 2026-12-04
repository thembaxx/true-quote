"use client";

import type { UIMessage } from "ai";
import { Renderer, buildSpecFromParts, getTextFromParts } from "@json-render/react";
import { registry } from "@/components/registry";
import { ResultSkeleton } from "@/components/cards/ResultSkeleton";
import { LiveTuner } from "@/components/live/LiveTuner";
import type { Profile } from "@/lib/profile";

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

  return (
    <article className="flex flex-col gap-4">
      {text && <p className="text-[15px] leading-relaxed text-ink/90">{text}</p>}
      {spec && <Renderer spec={spec} registry={registry} loading={streaming} />}
      <LiveTuner message={message} profile={profile} />
      {!spec && streaming && <ResultSkeleton />}
    </article>
  );
}
